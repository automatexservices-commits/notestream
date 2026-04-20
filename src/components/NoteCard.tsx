import { useEffect, useRef, useState } from "react";
import { Clock, Play, Sparkles, Trash2, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/timestamp";
import type { Note } from "@/lib/types";
import { cn } from "@/lib/utils";

interface NoteCardProps {
  note: Note;
  isActive?: boolean;
  isSummarizing?: boolean;
  onSeek: () => void;
  onChange: (content: string) => void;
  onDelete: () => void;
  onSummarize: () => void;
}

export const NoteCard = ({
  note,
  isActive,
  isSummarizing,
  onSeek,
  onChange,
  onDelete,
  onSummarize,
}: NoteCardProps) => {
  const [draft, setDraft] = useState(note.content);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setDraft(note.content), [note.content, note.id]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  const commit = () => {
    if (draft !== note.content) onChange(draft);
  };

  return (
    <div
      className={cn(
        "group rounded-xl border bg-surface p-4 shadow-card transition-smooth hover:shadow-elevated",
        isActive && "border-primary/40 ring-2 ring-primary/20",
        note.isAuto && !note.summary && "border-dashed",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          onClick={onSeek}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary-soft px-2.5 py-1 font-mono text-xs font-semibold text-accent-foreground transition-smooth hover:bg-primary hover:text-primary-foreground"
          aria-label={`Jump to ${formatTimestamp(note.timestamp)}`}
        >
          <Play className="h-3 w-3" />
          {formatTimestamp(note.timestamp)}
        </button>
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={onSummarize}
            disabled={isSummarizing}
            className="h-7 w-7"
            aria-label="Generate AI title and summary for this timestamp"
            title="AI summary"
          >
            {isSummarizing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-primary" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onDelete}
            className="h-7 w-7 opacity-0 transition-smooth group-hover:opacity-100"
            aria-label="Delete note"
          >
            <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
          </Button>
        </div>
      </div>

      {note.title && (
        <h3 className="mb-1 font-display text-sm font-semibold leading-snug text-foreground">
          {note.title}
        </h3>
      )}
      {note.summary && (
        <p className="mb-2 text-xs leading-relaxed text-muted-foreground">{note.summary}</p>
      )}

      <Textarea
        ref={ref}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        placeholder="Write what happens at this point in the video…"
        className="min-h-[60px] resize-none border-0 bg-transparent p-0 text-sm leading-relaxed shadow-none focus-visible:ring-0"
      />
      {note.isAuto && !note.content && !note.summary && (
        <div className="mt-2 inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-muted-foreground">
          <Clock className="h-3 w-3" /> Interval placeholder
        </div>
      )}
    </div>
  );
};
