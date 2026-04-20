import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { URLConverter } from "@/components/URLConverter";
import { YouTubePlayer } from "@/components/YouTubePlayer";
import { NotesPanel } from "@/components/NotesPanel";
import { IntervalControls } from "@/components/IntervalControls";
import { VideoMeta } from "@/components/VideoMeta";
import { fetchYouTubeMeta, youTubeWatchUrl } from "@/lib/youtube";
import { getSession, upsertSession } from "@/lib/storage";
import { supabase } from "@/integrations/supabase/client";
import type { Note, VideoSession } from "@/lib/types";

const buildIntervalNotes = (duration: number, intervalMin: number): Note[] => {
  if (duration <= 0 || intervalMin <= 0) return [];
  const step = intervalMin * 60;
  const out: Note[] = [];
  for (let t = 0; t < duration; t += step) {
    out.push({
      id: crypto.randomUUID(),
      timestamp: t,
      content: "",
      isAuto: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }
  return out;
};

const Index = () => {
  const [session, setSession] = useState<VideoSession | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const seekRef = useRef<((s: number) => void) | null>(null);
  const getCurrentRef = useRef<(() => number) | null>(null);

  // Persist on every change
  useEffect(() => {
    if (session) upsertSession(session);
  }, [session]);

  // Poll current time to keep the active-note highlight accurate
  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => {
      const t = getCurrentRef.current?.() ?? 0;
      setCurrentTime(t);
    }, 750);
    return () => window.clearInterval(id);
  }, [session]);

  const handleSubmitUrl = useCallback(async (videoId: string, rawUrl: string) => {
    const existing = getSession(videoId);
    if (existing) {
      setSession(existing);
      toast.success("Loaded existing session");
      return;
    }
    try {
      const meta = await fetchYouTubeMeta(videoId);
      const newSession: VideoSession = {
        id: videoId,
        url: youTubeWatchUrl(videoId),
        title: meta.title,
        author: meta.author_name,
        thumbnail: meta.thumbnail_url,
        duration: 0,
        intervalMinutes: 5,
        notes: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setSession(newSession);
      toast.success("Stream ready — generating notes once player loads");
    } catch (err) {
      console.error(err);
      toast.error("Could not load video metadata");
    }
  }, []);

  const handlePlayerReady = useCallback((duration: number) => {
    setSession((prev) => {
      if (!prev) return prev;
      // Only seed interval notes the first time we know the duration
      if (prev.duration > 0 && prev.notes.length > 0) return { ...prev, duration };
      const notes = buildIntervalNotes(duration, prev.intervalMinutes);
      return { ...prev, duration, notes };
    });
  }, []);

  const registerSeek = useCallback((fn: (s: number) => void) => {
    seekRef.current = fn;
  }, []);
  const registerGetCurrent = useCallback((fn: () => number) => {
    getCurrentRef.current = fn;
  }, []);

  const handleSeek = useCallback((s: number) => {
    seekRef.current?.(s);
    setCurrentTime(s);
  }, []);

  const handleAddAtCurrent = useCallback(() => {
    setSession((prev) => {
      if (!prev) return prev;
      const t = Math.floor(getCurrentRef.current?.() ?? currentTime);
      const note: Note = {
        id: crypto.randomUUID(),
        timestamp: t,
        content: "",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      return { ...prev, notes: [...prev.notes, note] };
    });
  }, [currentTime]);

  const handleUpdateNote = useCallback((id: string, content: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        notes: prev.notes.map((n) =>
          n.id === id ? { ...n, content, isAuto: false, updatedAt: Date.now() } : n,
        ),
      };
    });
  }, []);

  const handleDeleteNote = useCallback((id: string) => {
    setSession((prev) => prev ? { ...prev, notes: prev.notes.filter((n) => n.id !== id) } : prev);
  }, []);

  const handleIntervalChange = useCallback((mins: number) => {
    setSession((prev) => (prev ? { ...prev, intervalMinutes: mins } : prev));
  }, []);

  const handleSummarize = useCallback(
    async (noteId: string) => {
      if (!session) return;
      const sorted = [...session.notes].sort((a, b) => a.timestamp - b.timestamp);
      const idx = sorted.findIndex((n) => n.id === noteId);
      if (idx < 0) return;
      const startSec = Math.floor(sorted[idx].timestamp);
      const endSec = Math.floor(
        idx + 1 < sorted.length ? sorted[idx + 1].timestamp : session.duration || startSec + session.intervalMinutes * 60,
      );

      setSummarizingId(noteId);
      try {
        const { data, error } = await supabase.functions.invoke("summarize-interval", {
          body: { videoId: session.id, startSec, endSec },
        });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        const { title, summary } = data as { title: string; summary: string };
        setSession((prev) =>
          prev
            ? {
                ...prev,
                notes: prev.notes.map((n) =>
                  n.id === noteId ? { ...n, title, summary, updatedAt: Date.now() } : n,
                ),
              }
            : prev,
        );
        toast.success("Summary generated");
      } catch (e: any) {
        console.error(e);
        const msg = typeof e?.message === "string" ? e.message : "Failed to summarize";
        toast.error(msg.includes("captions") ? "No captions available for this video" : msg);
      } finally {
        setSummarizingId(null);
      }
    },
    [session],
  );

  const handleRegenerate = useCallback(() => {
    setSession((prev) => {
      if (!prev) return prev;
      const userNotes = prev.notes.filter((n) => !n.isAuto || n.content.trim().length > 0);
      const fresh = buildIntervalNotes(prev.duration, prev.intervalMinutes);
      // Avoid duplicating timestamps already covered by user notes
      const userTimes = new Set(userNotes.map((n) => Math.floor(n.timestamp)));
      const merged = [...userNotes, ...fresh.filter((n) => !userTimes.has(Math.floor(n.timestamp)))];
      toast.success(`Regenerated ${fresh.length} interval markers`);
      return { ...prev, notes: merged };
    });
  }, []);

  const headerNav = useMemo(
    () => (
      <header className="sticky top-0 z-20 border-b bg-surface/80 backdrop-blur">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-md bg-gradient-brand text-primary-foreground shadow-glow">
              <span className="font-display text-sm font-bold">N</span>
            </div>
            <span className="font-display text-base font-semibold tracking-tight">NoteStream</span>
          </div>
          <div className="text-xs text-muted-foreground">Workspace</div>
        </div>
      </header>
    ),
    [],
  );

  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-subtle">
        {headerNav}
        <main className="container flex min-h-[calc(100vh-3.5rem)] items-center py-16">
          <URLConverter onSubmit={handleSubmitUrl} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-subtle">
      {headerNav}
      <main className="container py-6">
        <VideoMeta session={session} onBack={() => setSession(null)} />

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="space-y-4">
            <YouTubePlayer
              videoId={session.id}
              onReady={handlePlayerReady}
              registerSeek={registerSeek}
              registerGetCurrent={registerGetCurrent}
            />
            <IntervalControls
              intervalMinutes={session.intervalMinutes}
              duration={session.duration}
              onChange={handleIntervalChange}
              onRegenerate={handleRegenerate}
            />
          </div>

          <aside className="rounded-2xl border bg-surface shadow-card lg:h-[calc(100vh-9rem)] lg:sticky lg:top-20">
            <NotesPanel
              session={session}
              currentTime={currentTime}
              summarizingId={summarizingId}
              onAddAtCurrent={handleAddAtCurrent}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onSeek={handleSeek}
              onSummarize={handleSummarize}
            />
          </aside>
        </div>
      </main>
    </div>
  );
};

export default Index;
