import { useRef, useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";

interface VideoPlayerProps {
  videoUrl?: string;
  imageUrl?: string;
  agentName: string;
  onVideoEnd?: () => void;
  isFullscreen?: boolean;
  /** 是否循环播放（默认根据 videoUrl 推断） */
  loop?: boolean;
  /** 在对话/全屏场景下使用更紧凑的高度 */
  compact?: boolean;
  className?: string;
}

const FALLBACK_VIDEO =
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";

const VideoPlayer = ({
  videoUrl,
  imageUrl,
  agentName,
  onVideoEnd,
  isFullscreen = false,
  loop,
  compact = false,
  className,
}: VideoPlayerProps) => {
  const videoARef = useRef<HTMLVideoElement>(null);
  const videoBRef = useRef<HTMLVideoElement>(null);
  /** 当前可见的视频：0=A, 1=B */
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const currentUrlRef = useRef(videoUrl || FALLBACK_VIDEO);
  const currentLoopRef = useRef(loop ?? false);

  const getActiveVideo = useCallback(() => {
    return activeIndexRef.current === 0 ? videoARef.current : videoBRef.current;
  }, []);

  const getInactiveVideo = useCallback(() => {
    return activeIndexRef.current === 0 ? videoBRef.current : videoARef.current;
  }, []);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const handlePlay = async () => {
      const active = getActiveVideo();
      if (active && !imageUrl) {
        try {
          await active.play();
        } catch (error) {
          console.log("自动播放被阻止，等待用户交互", error);
        }
      }
    };

    handlePlay();

    const handleUserInteraction = () => {
      handlePlay();
      document.removeEventListener("click", handleUserInteraction);
      document.removeEventListener("touchstart", handleUserInteraction);
    };

    document.addEventListener("click", handleUserInteraction);
    document.addEventListener("touchstart", handleUserInteraction);

    return () => {
      document.removeEventListener("click", handleUserInteraction);
      document.removeEventListener("touchstart", handleUserInteraction);
    };
  }, [imageUrl, activeIndex, getActiveVideo]);

  // 双缓冲视频切换：在隐藏的 video 中预加载，待 canplay 后再交叉淡入淡出，避免白/黑屏闪烁
  useEffect(() => {
    if (imageUrl) return;

    const url = videoUrl || FALLBACK_VIDEO;
    const shouldLoop = loop ?? false;

    const active = getActiveVideo();
    const inactive = getInactiveVideo();

    // 首次加载：当前视频无 src 时初始化
    if (active && !active.src) {
      active.src = url;
      active.loop = shouldLoop;
      active.load();
      active.play().catch(() => {});
      currentUrlRef.current = url;
      currentLoopRef.current = shouldLoop;
      return;
    }

    // 与当前相同则不重复切换
    if (currentUrlRef.current === url && currentLoopRef.current === shouldLoop) {
      if (active) {
        active.loop = shouldLoop;
        active.play().catch(() => {});
      }
      return;
    }

    if (!inactive) return;

    const handleCanPlay = () => {
      const curActive = getActiveVideo();
      if (curActive) curActive.pause();

      inactive.loop = shouldLoop;
      inactive.play().catch(() => {});

      currentUrlRef.current = url;
      currentLoopRef.current = shouldLoop;
      setActiveIndex((prev) => (prev === 0 ? 1 : 0));

      inactive.removeEventListener("canplay", handleCanPlay);
    };

    inactive.addEventListener("canplay", handleCanPlay);
    inactive.src = url;
    inactive.loop = shouldLoop;
    inactive.load();

    return () => {
      inactive.removeEventListener("canplay", handleCanPlay);
    };
  }, [videoUrl, imageUrl, loop, getActiveVideo, getInactiveVideo]);

  useEffect(() => {
    return () => {
      [videoARef.current, videoBRef.current].forEach((el) => {
        if (el) {
          el.pause();
          el.src = "";
          el.load();
        }
      });
    };
  }, []);

  const handleVideoEnd = useCallback(() => {
    if (onVideoEnd) onVideoEnd();
  }, [onVideoEnd]);

  if (imageUrl) {
    return (
      <div
        className={cn(
          "relative w-full mx-auto",
          isFullscreen ? "max-w-[1200px]" : "max-w-[1100px]",
          className
        )}
      >
        <div
          className={cn(
            "relative w-full aspect-[16/9] rounded-2xl overflow-hidden shadow-video bg-black",
            compact ? "max-h-[62vh]" : "max-h-[72vh]"
          )}
        >
          <img
            src={imageUrl}
            alt="课后内容"
            className="w-full h-full object-cover pointer-events-none"
            loading="eager"
          />
          <div className="absolute top-4 left-4 bg-primary/90 backdrop-blur-sm text-primary-foreground px-4 py-2 rounded-lg shadow-lg">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-accent rounded-full animate-pulse" />
              <span className="text-sm font-medium">智能体：{agentName}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative w-full mx-auto",
        isFullscreen ? "max-w-[1200px]" : "max-w-[1100px]",
        className
      )}
    >
      <div
        className={cn(
          "relative w-full aspect-[16/9] rounded-2xl overflow-hidden shadow-video bg-black",
          compact ? "max-h-[62vh]" : "max-h-[72vh]"
        )}
      >
        {/* 双缓冲：两个 video 叠放，用 opacity 交叉淡入淡出切换 */}
        <video
          ref={videoARef}
          className={cn(
            "absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300",
            activeIndex === 0 ? "opacity-100 z-10" : "opacity-0 z-0"
          )}
          autoPlay
          playsInline
          preload="auto"
          loop={loop ?? false}
          onEnded={handleVideoEnd}
        />
        <video
          ref={videoBRef}
          className={cn(
            "absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300",
            activeIndex === 1 ? "opacity-100 z-10" : "opacity-0 z-0"
          )}
          autoPlay
          playsInline
          preload="auto"
          loop={loop ?? false}
          onEnded={handleVideoEnd}
        />

        <div className="absolute top-4 left-4 bg-primary/90 backdrop-blur-sm text-primary-foreground px-4 py-2 rounded-lg shadow-lg z-20">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-accent rounded-full animate-pulse" />
            <span className="text-sm font-medium">智能体：{agentName}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoPlayer;
