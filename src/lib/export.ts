import type { Note, VideoSession } from "./types";
import { formatTimestamp } from "./timestamp";
import { youTubeWatchUrl } from "./youtube";

const sortByTime = (notes: Note[]) => [...notes].sort((a, b) => a.timestamp - b.timestamp);

export const exportMarkdown = (s: VideoSession): string => {
  const lines = [
    `# ${s.title}`,
    s.author ? `_by ${s.author}_` : "",
    s.url,
    "",
    `Duration: ${formatTimestamp(s.duration)} • Interval: every ${s.intervalMinutes} min`,
    "",
    "## Notes",
    "",
    ...sortByTime(s.notes).map(
      (n) => `- **[${formatTimestamp(n.timestamp)}](${youTubeWatchUrl(s.id, n.timestamp)})** — ${n.content || "_(empty)_"}`,
    ),
  ];
  return lines.filter(Boolean).join("\n");
};

export const exportJSON = (s: VideoSession): string => JSON.stringify(s, null, 2);

export const exportCSV = (s: VideoSession): string => {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [
    ["timestamp", "time", "content", "link"].join(","),
    ...sortByTime(s.notes).map((n) =>
      [
        n.timestamp.toString(),
        escape(formatTimestamp(n.timestamp)),
        escape(n.content),
        escape(youTubeWatchUrl(s.id, n.timestamp)),
      ].join(","),
    ),
  ];
  return rows.join("\n");
};

export const downloadFile = (filename: string, content: string, mime: string) => {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 60);
