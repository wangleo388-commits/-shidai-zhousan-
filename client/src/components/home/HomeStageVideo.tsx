import { useRef } from 'react';
import { useFadeLoopVideo } from '@client/src/hooks/use-fade-loop-video';

const BACKGROUND_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260328_083109_283f3553-e28f-428b-a723-d639c617eb2b.mp4';

export const HomeStageVideo = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useFadeLoopVideo(videoRef);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 top-[300px] z-0"
      aria-hidden="true"
    >
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        src={BACKGROUND_VIDEO_URL}
        muted
        playsInline
        preload="auto"
        tabIndex={-1}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background via-transparent to-background" />
    </div>
  );
};
