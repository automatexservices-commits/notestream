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

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  const titleLines = doc.splitTextToSize(session.title || "Untitled video", contentW);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24 + 4;

  // Meta line
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(110);
  const metaParts = [
    session.author ? `By ${session.author}` : "",
    `Duration ${formatTimestamp(session.duration)}`,
    `Interval ${session.intervalMinutes} min`,
  ].filter(Boolean);
  doc.text(metaParts.join("  •  "), margin, y);
  y += 14;
  doc.setTextColor(60, 80, 200);
  doc.textWithLink(session.url, margin, y, { url: session.url });
  y += 22;
  doc.setTextColor(0);

  // Divider
  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 18;

  // Section header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Timestamped Notes", margin, y);
  y += 20;

  const sorted = [...session.notes].sort((a, b) => a.timestamp - b.timestamp);

  if (sorted.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
    doc.setTextColor(120);
    doc.text("No notes yet.", margin, y);
  }

  for (const n of sorted) {
    ensureSpace(80);
    const ts = formatTimestamp(n.timestamp);
    const link = youTubeWatchUrl(session.id, n.timestamp);

    // Timestamp pill (text only) + link
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(80, 50, 200);
    doc.textWithLink(`▶ ${ts}`, margin, y, { url: link });
    const tsWidth = doc.getTextWidth(`▶ ${ts}`);

    // Inline title to the right of the timestamp
    if (n.title) {
      doc.setTextColor(20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      const titleX = margin + tsWidth + 10;
      const titleAvail = contentW - tsWidth - 10;
      const tLines = doc.splitTextToSize(n.title, titleAvail);
      doc.text(tLines, titleX, y);
      y += Math.max(14, tLines.length * 14);
    } else {
      y += 14;
    }
    doc.setTextColor(0);

    // Summary
    if (n.summary) {
      ensureSpace(40);
      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.setTextColor(70);
      const sLines = doc.splitTextToSize(n.summary, contentW);
      // page-break aware writer
      for (const line of sLines) {
        ensureSpace(14);
        doc.text(line, margin, y);
        y += 13;
      }
      doc.setTextColor(0);
    }

    // User note content
    if (n.content) {
      ensureSpace(20);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      const cLines = doc.splitTextToSize(n.content, contentW);
      for (const line of cLines) {
        ensureSpace(14);
        doc.text(line, margin, y);
        y += 14;
      }
    }

    y += 12;
    // Light divider
    doc.setDrawColor(235);
    ensureSpace(8);
    doc.line(margin, y, pageW - margin, y);
    y += 12;
  }

  // Footer page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(150);
    doc.text(`NoteStream  •  Page ${i} / ${pageCount}`, pageW / 2, pageH - 18, {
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
