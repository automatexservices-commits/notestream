import { useCallback, useEffect, useRef, useState } from "react";

type YouTubePlayerInstance = {
  destroy: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo?: () => void;
  getCurrentTime?: () => number;
  getDuration?: () => number;
};

type YouTubePlayerEvent = {
  data?: number;
  target: {
    getDuration?: () => number;
  };
};

type YouTubePlayerConstructor = new (
  elementId: string,
  config: {
    videoId: string;
    playerVars: {
      rel: number;
      modestbranding: number;
      playsinline: number;
    };
    events: {
      onReady: (event: YouTubePlayerEvent) => void;
      onStateChange: (event: YouTubePlayerEvent) => void;
    };
  },
) => YouTubePlayerInstance;

declare global {
  interface Window {
    YT?: {
      Player?: YouTubePlayerConstructor;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}


let apiPromise: Promise<void> | null = null;
const loadYouTubeAPI = (): Promise<void> => {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<void>((resolve) => {
    if (window.YT && window.YT.Player) {
      resolve();
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.body.appendChild(tag);
    }
  });
  return apiPromise;
};

export type PlayerState = {
  ready: boolean;
  duration: number;
  currentTime: number;
  playing: boolean;
};

export const useYouTubePlayer = (videoId: string | null, containerId: string) => {
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const [state, setState] = useState<PlayerState>({
    ready: false,
    duration: 0,
    currentTime: 0,
    playing: false,
  });

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    let interval: number | undefined;

    loadYouTubeAPI().then(() => {
      if (cancelled) return;
      // Tear down previous player if videoId changed
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          /* noop */
        }
        playerRef.current = null;
      }
      playerRef.current = new window.YT!.Player(containerId, {
        videoId,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: (e: YouTubePlayerEvent) => {
            const duration = e.target.getDuration?.() ?? 0;
            setState((s) => ({ ...s, ready: true, duration }));
          },
          onStateChange: (e: YouTubePlayerEvent) => {
            // 1 = playing
            setState((s) => ({ ...s, playing: e.data === 1 }));
            if (e.data === 1 && !interval) {
              interval = window.setInterval(() => {
                const t = playerRef.current?.getCurrentTime?.() ?? 0;
                const d = playerRef.current?.getDuration?.() ?? 0;
                setState((s) => ({ ...s, currentTime: t, duration: d || s.duration }));
              }, 500);
            } else if (e.data !== 1 && interval) {
              window.clearInterval(interval);
              interval = undefined;
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (interval) window.clearInterval(interval);
      try {
        playerRef.current?.destroy?.();
      } catch {
        /* noop */
      }
      playerRef.current = null;
    };
  }, [videoId, containerId]);

  const seekTo = useCallback((seconds: number, play = true) => {
    if (!playerRef.current) return;
    playerRef.current.seekTo(seconds, true);
    if (play) playerRef.current.playVideo?.();
    setState((s) => ({ ...s, currentTime: seconds }));
  }, []);

  const getCurrentTime = useCallback((): number => {
    return playerRef.current?.getCurrentTime?.() ?? state.currentTime;
  }, [state.currentTime]);

  return { state, seekTo, getCurrentTime };
};
