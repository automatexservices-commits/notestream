import { useMemo, useState } from "react";
import { Plus, Search, ArrowDownUp, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NoteCard } from "./NoteCard";
import type { Note, VideoSession } from "@/lib/types";
import { exportCSV, exportJSON, exportMarkdown, downloadFile, slugify } from "@/lib/export";
import { exportSessionPdf } from "@/lib/pdf";

type SortMode = "time" | "recent";

interface NotesPanelProps {
  session: VideoSession;
  currentTime: number;
  summarizingId: string | null;
  onAddAtCurrent: () => void;
  onUpdateNote: (id: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onSeek: (seconds: number) => void;
  onSummarize: (id: string) => void;
}

export const NotesPanel = ({
  session,
  currentTime,
  summarizingId,
  onAddAtCurrent,
  onUpdateNote,
  onDeleteNote,
  onSeek,
  onSummarize,
}: NotesPanelProps) => {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>("time");

  const filtered = useMemo(() => {
    let list: Note[] = [...session.notes];
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (n) =>
          n.content.toLowerCase().includes(q) ||
          n.title?.toLowerCase().includes(q) ||
          n.summary?.toLowerCase().includes(q),
      );
    }
    list.sort((a, b) =>
      sort === "time" ? a.timestamp - b.timestamp : b.updatedAt - a.updatedAt,
    );
    return list;
  }, [session.notes, query, sort]);

  const activeId = useMemo(() => {
    const sorted = [...session.notes].sort((a, b) => a.timestamp - b.timestamp);
    let active: string | undefined;
    for (const n of sorted) {
      if (n.timestamp <= currentTime) active = n.id;
      else break;
    }
    return active;
  }, [session.notes, currentTime]);

  const slug = slugify(session.title || session.id);
  const handleExport = (kind: "md" | "json" | "csv" | "pdf") => {
    if (kind === "md") downloadFile(`${slug}.md`, exportMarkdown(session), "text/markdown");
    if (kind === "json") downloadFile(`${slug}.json`, exportJSON(session), "application/json");
    if (kind === "csv") downloadFile(`${slug}.csv`, exportCSV(session), "text/csv");
    if (kind === "pdf") exportSessionPdf(session);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b bg-surface/80 p-4 backdrop-blur">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">Notes</h2>
          <div className="flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Export">
                  <Download className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => handleExport("pdf")}>PDF (.pdf)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("md")}>Markdown (.md)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("json")}>JSON (.json)</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("csv")}>CSV (.csv)</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Sort">
                  <ArrowDownUp className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setSort("time")}>By timestamp</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSort("recent")}>Most recently edited</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-surface-muted px-3">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes…"
            className="border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
            aria-label="Search notes"
          />
        </div>
        <Button
          onClick={onAddAtCurrent}
          className="mt-3 w-full bg-gradient-brand font-semibold text-primary-foreground shadow-glow hover:opacity-95"
        >
          <Plus className="mr-1.5 h-4 w-4" /> Add note at current time
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-muted-foreground">
            {query ? "No notes match your search." : "No notes yet."}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                isActive={n.id === activeId}
                isSummarizing={summarizingId === n.id}
                onSeek={() => onSeek(n.timestamp)}
                onChange={(content) => onUpdateNote(n.id, content)}
                onDelete={() => onDeleteNote(n.id)}
                onSummarize={() => onSummarize(n.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
