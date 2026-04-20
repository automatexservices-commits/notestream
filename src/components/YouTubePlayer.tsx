import { useEffect } from "react";
import { useYouTubePlayer } from "@/hooks/useYouTubePlayer";

interface YouTubePlayerProps {
  videoId: string;
  onReady?: (duration: number) => void;
  registerSeek?: (fn: (seconds: number) => void) => void;
  registerGetCurrent?: (fn: () => number) => void;
}

const CONTAINER_ID = "notestream-yt-player";

export const YouTubePlayer = ({ videoId, onReady, registerSeek, registerGetCurrent }: YouTubePlayerProps) => {
  const { state, seekTo, getCurrentTime } = useYouTubePlayer(videoId, CONTAINER_ID);

  useEffect(() => {
    if (state.ready && state.duration > 0) onReady?.(state.duration);
  }, [state.ready, state.duration, onReady]);

  useEffect(() => {
    registerSeek?.(seekTo);
    registerGetCurrent?.(getCurrentTime);
  }, [seekTo, getCurrentTime, registerSeek, registerGetCurrent]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl bg-black shadow-elevated">
      <div className="aspect-video w-full">
        <div id={CONTAINER_ID} className="h-full w-full" />
      </div>
    </div>
  );
};
