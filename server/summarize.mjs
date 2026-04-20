import OpenAI from "openai";

const SUMMARY_SCHEMA = {
  name: "segment_summary",
  strict: true,
  schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "4-7 word title" },
      summary: { type: "string", description: "2-4 sentence summary" },
    },
    required: ["title", "summary"],
    additionalProperties: false,
  },
};

const httpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

function parseTimedTextXml(xml) {
  const cues = [];
  const re = /<text\s+start="([^"]+)"\s+dur="([^"]+)"[^>]*>([\s\S]*?)<\/text>/g;
  let match;

  while ((match = re.exec(xml)) !== null) {
    const text = match[3]
      .replace(/&amp;/g, "&")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (text) {
      cues.push({
        start: Number.parseFloat(match[1]),
        dur: Number.parseFloat(match[2]),
        text,
      });
    }
  }

  return cues;
}

async function fetchCaptionTracks(videoId) {
  const html = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept-Language": "en-US,en;q=0.9",
    },
  }).then((response) => response.text());

  const match = html.match(/ytInitialPlayerResponse\s*=\s*(\{[\s\S]*?\});/);
  if (!match) return [];

  try {
    const data = JSON.parse(match[1]);
    const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    return tracks.map((track) => ({
      baseUrl: track.baseUrl,
      lang: track.languageCode,
    }));
  } catch {
    return [];
  }
}

async function getTranscriptForRange(videoId, startSec, endSec) {
  const tracks = await fetchCaptionTracks(videoId);
  if (tracks.length === 0) return "";

  const track = tracks.find((item) => item.lang?.startsWith("en")) ?? tracks[0];
  const xml = await fetch(track.baseUrl).then((response) => response.text());
  const cues = parseTimedTextXml(xml);
  const slice = cues.filter((cue) => cue.start + cue.dur >= startSec && cue.start <= endSec);
  return slice.map((cue) => cue.text).join(" ").trim();
}

function hasNoteContext(fallbackContext) {
  return Boolean(
    fallbackContext?.noteContent?.trim() ||
      fallbackContext?.previousNoteContent?.trim() ||
      fallbackContext?.previousNoteSummary?.trim() ||
      fallbackContext?.nextNoteContent?.trim() ||
      fallbackContext?.nextNoteSummary?.trim(),
  );
}

function buildAiPayload(source, transcript, startSec, endSec, fallbackContext) {
  const timeRange = `${Math.floor(startSec)}s to ${Math.floor(endSec)}s`;

  if (source === "transcript") {
    return {
      system:
        "You summarize a segment of a YouTube video transcript. Produce a punchy 4-7 word title and a concise 2-4 sentence summary capturing the key points. Be specific, no fluff.",
      user: `Time range: ${timeRange}\n\nTranscript segment:\n\n${transcript.slice(0, 8000)}`,
    };
  }

  if (source === "notes") {
    return {
      system:
        "You summarize a YouTube segment using the user's own notes when no transcript is available. Stay faithful to the notes, do not invent specifics, and keep uncertainty explicit when context is thin. Return a punchy 4-7 word title and a concise 2-4 sentence summary.",
      user: [
        `Video title: ${fallbackContext?.videoTitle ?? "Unknown"}`,
        `Video author: ${fallbackContext?.videoAuthor ?? "Unknown"}`,
        `Time range: ${timeRange}`,
        "",
        "Current note:",
        fallbackContext?.noteContent?.trim() || "(empty)",
        "",
        "Previous note context:",
        fallbackContext?.previousNoteSummary?.trim() || fallbackContext?.previousNoteContent?.trim() || "(none)",
        "",
        "Next note context:",
        fallbackContext?.nextNoteSummary?.trim() || fallbackContext?.nextNoteContent?.trim() || "(none)",
      ].join("\n"),
    };
  }

  return {
    system:
      "You are helping inside a YouTube note-taking app. No captions or user notes are available for this segment, so do not invent the segment contents. Return a short title and a brief, honest summary that tells the user captions were unavailable and they should add a quick note for AI summarization.",
    user: [
      `Video title: ${fallbackContext?.videoTitle ?? "Unknown"}`,
      `Video author: ${fallbackContext?.videoAuthor ?? "Unknown"}`,
      `Time range: ${timeRange}`,
      "Constraint: no transcript or note text is available for this segment.",
    ].join("\n"),
  };
}

export async function summarizeVideoSegment(payload, apiKey) {
  const { videoId, startSec, endSec, fallbackContext } = payload ?? {};

  if (!videoId || typeof startSec !== "number" || typeof endSec !== "number") {
    throw httpError(400, "videoId, startSec, endSec required");
  }

  if (!apiKey) {
    throw httpError(500, "OPENAI_API_KEY is missing");
  }

  const transcript = await getTranscriptForRange(videoId, startSec, endSec);
  const source = transcript ? "transcript" : hasNoteContext(fallbackContext) ? "notes" : "metadata";
  const prompt = buildAiPayload(source, transcript, startSec, endSec, fallbackContext);
  const openai = new OpenAI({ apiKey });

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    response_format: {
      type: "json_schema",
      json_schema: SUMMARY_SCHEMA,
    },
  });

  const content = completion.choices[0]?.message?.content;
  const parsed = typeof content === "string" ? JSON.parse(content) : null;

  if (!parsed?.title || !parsed?.summary) {
    throw httpError(500, "Bad AI response");
  }

  return {
    title: parsed.title,
    summary: parsed.summary,
    source,
  };
}

export function toHttpError(error) {
  if (error && typeof error === "object" && "status" in error && typeof error.status === "number") {
    const message = "message" in error && typeof error.message === "string" ? error.message : "Request failed";
    return { status: error.status, error: message };
  }

  if (error && typeof error === "object" && "status" in error) {
    const status = typeof error.status === "number" ? error.status : 500;
    if (status === 429) return { status: 429, error: "Rate limit reached. Try again shortly." };
    if (status === 401) return { status: 401, error: "OpenAI API key is invalid." };
    if (status === 402) return { status: 402, error: "OpenAI credits exhausted." };
  }

  return {
    status: 500,
    error: error instanceof Error ? error.message : "Unknown error",
  };
}
