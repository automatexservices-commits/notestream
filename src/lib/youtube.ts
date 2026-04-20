export const parseYouTubeId = (input: string): string | null => {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[\w-]{11}$/.test(trimmed)) return trimmed;
  const re = /(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/v\/)([\w-]{11})/;
  const m = trimmed.match(re);
  return m?.[1] ?? null;
};

export type OEmbedMeta = {
  title: string;
  author_name?: string;
  thumbnail_url: string;
};

export const fetchYouTubeMeta = async (videoId: string): Promise<OEmbedMeta> => {
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
  if (!res.ok) {
    // Fallback: build minimal meta so the app still works offline-ish
    return {
      title: `YouTube Video ${videoId}`,
      thumbnail_url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    };
  }
  return res.json();
};

export const youTubeWatchUrl = (videoId: string, t?: number) =>
  `https://www.youtube.com/watch?v=${videoId}${t ? `&t=${Math.floor(t)}s` : ""}`;
