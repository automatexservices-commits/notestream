import { corsHeaders } from "https://esm.sh/@supabase/supabase-js@2.95.0/cors";

interface CaptionCue {
  start: number;
  dur: number;
  text: string;
}

// Parse YouTube timedtext XML (basic format)
function parseTimedTextXml(xml: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  const re = /<text\s+start="([^"]+)"\s+dur="([^"]+)"[^>]*>([\s\S]*?)<\/text>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const text = m[3]
      .replace(/&amp;/g, "&")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) cues.push({ start: parseFloat(m[1]), dur: parseFloat(m[2]), text });
  }
  return cues;
}

async function fetchCaptionTracks(videoId: string): Promise<{ baseUrl: string; lang: string }[]> {
  // Fetch the watch page and pull caption track list from ytInitialPlayerResponse
  const html = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
    headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en-US,en;q=0.9" },
  }).then((r) => r.text());

  const m = html.match(/ytInitialPlayerResponse\s*=\s*(\{[\s\S]*?\});/);
  if (!m) return [];
  try {
    const data = JSON.parse(m[1]);
    const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
    return tracks.map((t: any) => ({ baseUrl: t.baseUrl as string, lang: t.languageCode as string }));
  } catch {
    return [];
  }
}

async function getTranscriptForRange(videoId: string, startSec: number, endSec: number): Promise<string> {
  const tracks = await fetchCaptionTracks(videoId);
  if (tracks.length === 0) return "";
  // Prefer English
  const track = tracks.find((t) => t.lang.startsWith("en")) ?? tracks[0];
  const xml = await fetch(track.baseUrl).then((r) => r.text());
  const cues = parseTimedTextXml(xml);
  const slice = cues.filter((c) => c.start + c.dur >= startSec && c.start <= endSec);
  return slice.map((c) => c.text).join(" ").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { videoId, startSec, endSec } = await req.json();
    if (!videoId || typeof startSec !== "number" || typeof endSec !== "number") {
      return new Response(JSON.stringify({ error: "videoId, startSec, endSec required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const transcript = await getTranscriptForRange(videoId, startSec, endSec);
    if (!transcript) {
      return new Response(
        JSON.stringify({
          error: "No captions available for this video segment.",
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content:
              "You summarize a segment of a YouTube video transcript. Produce a punchy 4-7 word title and a concise 2-4 sentence summary capturing the key points. Be specific, no fluff.",
          },
          {
            role: "user",
            content: `Transcript segment:\n\n${transcript.slice(0, 8000)}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "emit_summary",
              description: "Return the title and summary for the segment.",
              parameters: {
                type: "object",
                properties: {
                  title: { type: "string", description: "4-7 word title" },
                  summary: { type: "string", description: "2-4 sentence summary" },
                },
                required: ["title", "summary"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "emit_summary" } },
      }),
    });

    if (aiResp.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limit reached. Try again shortly." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (aiResp.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted. Add credits in Settings → Workspace → Usage." }), {
        status: 402,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!aiResp.ok) {
      const t = await aiResp.text();
      console.error("AI error", aiResp.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResp.json();
    const call = data?.choices?.[0]?.message?.tool_calls?.[0];
    const args = call?.function?.arguments ? JSON.parse(call.function.arguments) : null;
    if (!args?.title || !args?.summary) {
      return new Response(JSON.stringify({ error: "Bad AI response" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ title: args.title, summary: args.summary }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
