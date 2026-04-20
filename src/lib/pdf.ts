import jsPDF from "jspdf";
import type { VideoSession } from "./types";
import { formatTimestamp } from "./timestamp";
import { youTubeWatchUrl } from "./youtube";

export const exportSessionPdf = (session: VideoSession) => {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeWrappedText = (
    text: string,
    options?: {
      font?: "normal" | "bold" | "italic" | "bolditalic";
      size?: number;
      color?: number | [number, number, number];
      lineHeight?: number;
      indent?: number;
    },
  ) => {
    const {
      font = "normal",
      size = 11,
      color = 0,
      lineHeight = 14,
      indent = 0,
    } = options ?? {};

    doc.setFont("helvetica", font);
    doc.setFontSize(size);
    if (typeof color === "number") doc.setTextColor(color);
    else doc.setTextColor(color[0], color[1], color[2]);

    const lines = doc.splitTextToSize(text, contentW - indent);
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
    doc.setTextColor(0);
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(session.title || "Untitled video", contentW);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24 + 4;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(110);
  const metaParts = [
    session.author ? `By ${session.author}` : "",
    `Duration ${formatTimestamp(session.duration)}`,
    `Interval ${session.intervalMinutes} min`,
  ].filter(Boolean);
  doc.text(metaParts.join(" | "), margin, y);
  y += 14;
  doc.setTextColor(60, 80, 200);
  doc.textWithLink(session.url, margin, y, { url: session.url });
  y += 22;
  doc.setTextColor(0);

  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Summary", margin, y);
  y += 20;

  const sorted = [...session.notes].sort((a, b) => a.timestamp - b.timestamp);

  if (sorted.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
    doc.setTextColor(120);
    doc.text("No notes yet.", margin, y);
  }

  for (const note of sorted) {
    ensureSpace(110);

    const ts = formatTimestamp(note.timestamp);
    const link = youTubeWatchUrl(session.id, note.timestamp);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(90, 90, 90);
    doc.textWithLink(`Timestamp: ${ts}`, margin, y, { url: link });
    y += 16;
    doc.setTextColor(0);

    writeWrappedText(`Title: ${note.title || "Untitled segment"}`, {
      font: "bold",
      size: 12,
      color: [20, 20, 20],
      lineHeight: 15,
    });
    y += 2;

    writeWrappedText("Summary:", {
      font: "bold",
      size: 10,
      color: [70, 70, 70],
      lineHeight: 12,
    });
    writeWrappedText(note.summary || "No AI summary available for this timestamp yet.", {
      font: "normal",
      size: 10,
      color: [70, 70, 70],
      lineHeight: 13,
      indent: 8,
    });

    if (note.content) {
      y += 6;
      writeWrappedText("Notes:", {
        font: "bold",
        size: 10,
        color: [70, 70, 70],
        lineHeight: 12,
      });
      writeWrappedText(note.content, {
        font: "normal",
        size: 10,
        color: [30, 30, 30],
        lineHeight: 13,
        indent: 8,
      });
    }

    y += 14;
    doc.setDrawColor(235);
    ensureSpace(8);
    doc.line(margin, y, pageW - margin, y);
    y += 12;
  }

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(150);
    doc.text(`NoteStream | Page ${i} / ${pageCount}`, pageW / 2, pageH - 18, {
      align: "center",
    });
  }

  const slug = (session.title || session.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);

  doc.save(`${slug || session.id}.pdf`);
};
