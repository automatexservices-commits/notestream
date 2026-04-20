import { ArrowLeft, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTimestamp } from "@/lib/timestamp";
import type { VideoSession } from "@/lib/types";

interface VideoMetaProps {
  session: VideoSession;
  onBack: () => void;
}

export const VideoMeta = ({ session, onBack }: VideoMetaProps) => {
  return (
    <div className="flex items-start gap-4">
      <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back" className="mt-1 shrink-0">
        <ArrowLeft className="h-4 w-4" />
      </Button>
      <div className="min-w-0 flex-1">
        <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Now Streaming</div>
        <h1 className="mt-1 line-clamp-2 font-display text-2xl font-bold tracking-tight md:text-3xl">
          {session.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {session.author && <span>{session.author}</span>}
          {session.duration > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {formatTimestamp(session.duration)}
            </span>
          )}
          <span className="font-mono text-xs">#{session.id}</span>
        </div>
      </div>
    </div>
  );
};
