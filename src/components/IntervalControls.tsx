import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

interface IntervalControlsProps {
  intervalMinutes: number;
  duration: number;
  onChange: (mins: number) => void;
  onRegenerate: () => void;
}

const PRESETS = [3, 5, 10, 15];

export const IntervalControls = ({ intervalMinutes, duration, onChange, onRegenerate }: IntervalControlsProps) => {
  const count = duration > 0 ? Math.ceil(duration / (intervalMinutes * 60)) : 0;

  return (
    <div className="rounded-xl border bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Interval</div>
          <div className="font-display text-lg font-semibold">Every {intervalMinutes} min</div>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          {count} placeholder{count === 1 ? "" : "s"}
        </div>
      </div>
      <div className="mt-4">
        <Slider
          value={[intervalMinutes]}
          min={1}
          max={30}
          step={1}
          onValueChange={(v) => onChange(v[0])}
          aria-label="Interval minutes"
        />
      </div>
      <div className="mt-3 flex items-center gap-2">
        {PRESETS.map((m) => (
          <button
            key={m}
            onClick={() => onChange(m)}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-smooth ${
              m === intervalMinutes
                ? "border-primary bg-primary-soft text-accent-foreground"
                : "border-border bg-surface-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            {m}m
          </button>
        ))}
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={onRegenerate}>
          Regenerate
        </Button>
      </div>
    </div>
  );
};
