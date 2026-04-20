import { useState } from "react";
import { Sparkles, Link2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseYouTubeId } from "@/lib/youtube";
import { toast } from "sonner";

interface URLConverterProps {
  onSubmit: (videoId: string, rawUrl: string) => void;
}

export const URLConverter = ({ onSubmit }: URLConverterProps) => {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);

  const handle = async () => {
    const id = parseYouTubeId(value);
    if (!id) {
      toast.error("That doesn't look like a valid YouTube URL");
      return;
    }
    setLoading(true);
    onSubmit(id, value);
    setLoading(false);
  };

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-in">
      <div className="mb-10 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-4 py-1.5 text-xs font-medium uppercase tracking-[0.18em] text-accent-foreground">
          <Sparkles className="h-3.5 w-3.5" /> New Stream
        </div>
        <h1 className="mt-6 font-display text-5xl font-bold tracking-tight text-[#0f4a8a] md:text-6xl">
          NOTE STREAM
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
          Turn YouTube videos into timestamped notes, AI summaries, and organized
          insights that stay synced with playback.
        </p>
      </div>

      <div className="rounded-2xl border bg-surface p-2 shadow-card">
        <div className="flex items-stretch gap-2">
          <div className="flex flex-1 items-center gap-3 rounded-xl bg-surface-muted px-4">
            <Link2 className="h-4 w-4 text-muted-foreground" />
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handle()}
              placeholder="Paste YouTube video URL or ID"
              className="border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0"
              aria-label="YouTube URL"
            />
          </div>
          <Button
            onClick={handle}
            disabled={loading || !value.trim()}
            className="h-12 rounded-xl bg-gradient-brand px-6 font-semibold text-primary-foreground shadow-glow hover:opacity-95"
          >
            Convert <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { t: "Auto intervals", d: "Generate notes every 5 / 10 / 15 minutes." },
          { t: "Click-to-seek", d: "Every note jumps the player to its timestamp." },
          { t: "Local & private", d: "Saved in your browser. Export anytime." },
        ].map((f) => (
          <div
            key={f.t}
            className="rounded-xl border bg-surface p-4 shadow-card transition-smooth hover:-translate-y-0.5 hover:shadow-elevated"
          >
            <div className="font-display text-base font-semibold">{f.t}</div>
            <div className="mt-1 text-sm text-muted-foreground">{f.d}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
