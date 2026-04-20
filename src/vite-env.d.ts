/// <reference types="vite/client" />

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

export {};
