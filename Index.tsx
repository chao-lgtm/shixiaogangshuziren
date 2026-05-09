import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VideoPlayer from "@/components/VideoPlayer";
import OutputPanel, { OutputMessage } from "@/components/OutputPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CozeWorkflowEvent, streamCozeWorkflow } from "@/lib/coze";
import { VIDEO_PATHS } from "@/lib/videoPaths";
import {
  Maximize,
  Minimize,
  MessageSquare,
  Send,
  X,
  Mic,
} from "lucide-react";
import greatWallBg from "@/assets/great-wall-bg.jpg";
import qrcode from "@/assets/qrcode.png";

/** 数字人流程状态 */
type DigitalHumanPhase = "idle" | "listening" | "thinking" | "playing";

/** 当前播放的视频类型 */
type VideoState =
  | { type: "standby"; loop: true }
  | { type: "digitalHumanStandby"; loop: true }
  | { type: "content"; url: string; loop: false; onEnd: () => void };

const Index = () => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [inputMessage, setInputMessage] = useState("");
  const [isCallingWorkflow, setIsCallingWorkflow] = useState(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);

  /** 初始屏：页面加载时展示总问题.png，点击总问题按钮后转为待机视频 */
  const [isInitialTotalQuestionScreen, setIsInitialTotalQuestionScreen] = useState(true);
  /** 总问题浮层显示（进入视频模式后，点击总问题按钮切换） */
  const [showTotalQuestion, setShowTotalQuestion] = useState(false);

  /** 当前视频状态 */
  const [videoState, setVideoState] = useState<VideoState>({
    type: "standby",
    loop: true,
  });

  /** 重点解读模式：循环 video2，再次点击回待机 */
  const [isZhongdianActive, setIsZhongdianActive] = useState(false);
  /** 史料包模式：循环 video7，再次点击回待机 */
  const [isShiliaobaoActive, setIsShiliaobaoActive] = useState(false);
  /** 展区解读模式：循环 video12，再次点击回待机 */
  const [isZhanquActive, setIsZhanquActive] = useState(false);

  /** 数字人模式：进入数字人流程后的状态 */
  const [digitalHumanPhase, setDigitalHumanPhase] = useState<DigitalHumanPhase>("idle");
  /** 数字人提问计数：0=未提问, 1=已播v10, 2=已播v11, 3=可返回待机 */
  const digitalHumanQuestionCountRef = useRef(0);

  /** 当前视频结束回调（避免闭包过时） */
  const onVideoEndRef = useRef<(() => void) | null>(null);

  const currentAgent = useMemo(() => "史小纲", []);

  const buildId = () =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);

  const createWelcomeMessage = (): OutputMessage => ({
    id: buildId(),
    type: "agent",
    content: `你好！我是${currentAgent}，你的历史教育小助手。`,
    timestamp: new Date(),
    isNew: false,
  });

  const [messages, setMessages] = useState<OutputMessage[]>([createWelcomeMessage()]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const playStandby = useCallback(() => {
    setIsInitialTotalQuestionScreen(false);
    setVideoState({ type: "standby", loop: true });
    setDigitalHumanPhase("idle");
    setIsZhongdianActive(false);
    setIsShiliaobaoActive(false);
    setIsZhanquActive(false);
  }, []);

  const playDigitalHumanStandby = useCallback(() => {
    setVideoState({ type: "digitalHumanStandby", loop: true });
    setDigitalHumanPhase("idle");
  }, []);

  const playContentOnce = useCallback((url: string, onEnd: () => void) => {
    setIsInitialTotalQuestionScreen(false);
    setVideoState({ type: "content", url, loop: false, onEnd });
  }, []);

  const playContentLoop = useCallback((url: string) => {
    setIsInitialTotalQuestionScreen(false);
    setVideoState({
      type: "content",
      url,
      loop: true,
      onEnd: () => {},
    });
  }, []);

  const handleVideoEnd = useCallback(() => {
    onVideoEndRef.current?.();
    onVideoEndRef.current = null;
  }, []);

  useEffect(() => {
    if (videoState.type === "content" && !videoState.loop) {
      onVideoEndRef.current = videoState.onEnd;
    } else {
      onVideoEndRef.current = null;
    }
  }, [videoState]);

  const handleTotalQuestionToggle = useCallback(() => {
    if (isInitialTotalQuestionScreen) {
      setIsInitialTotalQuestionScreen(false);
      playStandby();
    } else {
      setShowTotalQuestion((prev) => !prev);
    }
  }, [isInitialTotalQuestionScreen, playStandby]);

  // 自我介绍 -> video1 -> 待机
  const handleIntro = useCallback(() => {
    playContentOnce(VIDEO_PATHS.video1, playStandby);
  }, [playContentOnce, playStandby]);

  // 重点解读：点击循环 video2，再次点击回待机
  const handleZhongdian = useCallback(() => {
    if (isZhongdianActive) {
      playStandby();
    } else {
      setIsZhongdianActive(true);
      setIsShiliaobaoActive(false);
      setIsZhanquActive(false);
      playContentLoop(VIDEO_PATHS.video2);
    }
  }, [isZhongdianActive, playStandby, playContentLoop]);

  /** 提问问题轮播索引 0~3 对应 video3~6 */
  const tiwenIndexRef = useRef(0);

  // 提问问题 -> 依次播放 video3,4,5,6 循环
  const handleTiwen = useCallback(() => {
    const urls = [
      VIDEO_PATHS.video3,
      VIDEO_PATHS.video4,
      VIDEO_PATHS.video5,
      VIDEO_PATHS.video6,
    ] as const;
    const url = urls[tiwenIndexRef.current];
    tiwenIndexRef.current = (tiwenIndexRef.current + 1) % 4;
    playContentOnce(url, playStandby);
  }, [playContentOnce, playStandby]);

  // 史料包：点击循环 video7，再次点击回待机
  const handleShiliaobao = useCallback(() => {
    if (isShiliaobaoActive) {
      playStandby();
    } else {
      setIsZhongdianActive(false);
      setIsShiliaobaoActive(true);
      setIsZhanquActive(false);
      playContentLoop(VIDEO_PATHS.video7);
    }
  }, [isShiliaobaoActive, playStandby, playContentLoop]);

  // 数字人提问：video8->video9->数字人待机（不直接显示倾听中，由下方提问按钮控制）
  const handleDigitalHumanTiwen = useCallback(() => {
    const isPlayingDigitalHuman = videoState.type === "content" && (
      videoState.url.includes("8.mp4") ||
      videoState.url.includes("9.mp4") ||
      videoState.url.includes("10.mp4") ||
      videoState.url.includes("11.mp4")
    );

    if (videoState.type === "standby" || (videoState.type === "content" && !isPlayingDigitalHuman)) {
      playContentOnce(VIDEO_PATHS.video8, () => {
        playContentOnce(VIDEO_PATHS.video9, () => {
          playDigitalHumanStandby();
          setDigitalHumanPhase("idle"); // 完成后显示「提问」而非直接倾听中
        });
      });
    }
  }, [videoState, playContentOnce, playDigitalHumanStandby]);

  // 向史小纲提问按钮：idle时点击->倾听中；倾听中点击->思考中5秒->video10/11；video11播完直接回待机
  const handleTiwenButton = useCallback(() => {
    if (digitalHumanPhase === "thinking") return;

    if (digitalHumanPhase === "idle") {
      setDigitalHumanPhase("listening");
      return;
    }

    if (digitalHumanPhase === "listening") {
      setDigitalHumanPhase("thinking");
    }
  }, [digitalHumanPhase]);

  // 思考中 5 秒后的视频播放
  useEffect(() => {
    if (digitalHumanPhase !== "thinking") return;

    const timer = setTimeout(() => {
      const count = digitalHumanQuestionCountRef.current;
      if (count === 0) {
        digitalHumanQuestionCountRef.current = 1;
        playContentOnce(VIDEO_PATHS.video10, playDigitalHumanStandby);
      } else {
        digitalHumanQuestionCountRef.current = 2;
        // video11 播完后直接回待机，不再进数字人待机
        playContentOnce(VIDEO_PATHS.video11, playStandby);
      }
      setDigitalHumanPhase("idle");
    }, 5000);

    return () => clearTimeout(timer);
  }, [digitalHumanPhase, playContentOnce, playDigitalHumanStandby, playStandby]);

  // 展区解读：点击循环 video12，再次点击回待机
  const handleZhanqu = useCallback(() => {
    if (isZhanquActive) {
      playStandby();
    } else {
      setIsZhongdianActive(false);
      setIsShiliaobaoActive(false);
      setIsZhanquActive(true);
      playContentLoop(VIDEO_PATHS.video12);
    }
  }, [isZhanquActive, playStandby, playContentLoop]);

  // 历史思维 -> video13 -> 待机
  const handleLishi = useCallback(() => {
    playContentOnce(VIDEO_PATHS.video13, playStandby);
  }, [playContentOnce, playStandby]);

  // 课后 -> video14 -> 待机
  const handleKehou = useCallback(() => {
    playContentOnce(VIDEO_PATHS.video14, playStandby);
  }, [playContentOnce, playStandby]);

  // 键盘 1-9 对应：总问题、自我介绍、重点解读、提问问题、史料包、数字人、展区解读、历史思维、课后
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;

      const key = e.key;
      if (key < "1" || key > "9") return;

      e.preventDefault();
      const map: Record<string, () => void> = {
        "1": handleTotalQuestionToggle,
        "2": handleIntro,
        "3": handleZhongdian,
        "4": handleTiwen,
        "5": handleShiliaobao,
        "6": handleDigitalHumanTiwen,
        "7": handleZhanqu,
        "8": handleLishi,
        "9": handleKehou,
      };
      map[key]?.();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    handleTotalQuestionToggle,
    handleIntro,
    handleZhongdian,
    handleTiwen,
    handleShiliaobao,
    handleDigitalHumanTiwen,
    handleZhanqu,
    handleLishi,
    handleKehou,
  ]);

  // 计算当前视频 URL 和 loop
  const { videoUrl, videoLoop } = useMemo(() => {
    if (videoState.type === "standby") {
      return { videoUrl: VIDEO_PATHS.standby, videoLoop: true };
    }
    if (videoState.type === "digitalHumanStandby") {
      return { videoUrl: VIDEO_PATHS.digitalHumanStandby, videoLoop: true };
    }
    return {
      videoUrl: videoState.url,
      videoLoop: videoState.loop,
    };
  }, [videoState]);

  const resetConversation = () => {
    setMessages([createWelcomeMessage()]);
    setInputMessage("");
    setShowChat(true);
  };

  const updateMessageContent = (id: string, nextContent: string) => {
    setMessages((prev) =>
      prev.map((msg) => (msg.id === id ? { ...msg, content: nextContent } : msg))
    );
  };

  const resolveContent = (payload: unknown): string => {
    if (!payload) return "";
    if (typeof payload === "string") return payload;

    if (Array.isArray(payload)) {
      for (const item of payload) {
        const chunk = resolveContent(item);
        if (chunk) return chunk;
      }
    }

    if (typeof payload === "object") {
      const record = payload as Record<string, unknown>;
      const candidate =
        record.output ?? record.output_text ?? record.content ?? record.message;

      if (typeof candidate === "string") return candidate;
      if (
        candidate &&
        typeof candidate === "object" &&
        "content" in (candidate as Record<string, unknown>)
      ) {
        const inner = (candidate as Record<string, unknown>).content;
        if (typeof inner === "string") return inner;
      }
      return JSON.stringify(payload);
    }

    return "";
  };

  const extractCozeChunk = (event: CozeWorkflowEvent): string => {
    if (event.data) {
      if (event.data.content && typeof event.data.content === "string") {
        try {
          const parsedContent = JSON.parse(event.data.content);
          if (parsedContent.output) return parsedContent.output;
          return typeof parsedContent === "string" ? parsedContent : JSON.stringify(parsedContent);
        } catch {
          return event.data.content;
        }
      }
      if (typeof event.data === "string") {
        try {
          const parsed = JSON.parse(event.data);
          const chunk = resolveContent(parsed);
          if (chunk) return chunk;
        } catch {
          return event.data;
        }
      } else {
        const chunk = resolveContent(event.data);
        if (chunk) return chunk;
      }
    }

    return (
      resolveContent(event.output_text) ||
      resolveContent(event.output) ||
      resolveContent(event.content) ||
      resolveContent(event.message) ||
      ""
    );
  };

  const appendAgentChunk = (agentMessageId: string, chunk: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === agentMessageId ? { ...msg, content: `${msg.content}${chunk}` } : msg
      )
    );
  };

  const handleCozeEvent = (agentMessageId: string) => {
    let hasReplacedInitialContent = false;

    return (event: CozeWorkflowEvent) => {
      const isDone = event.type === "done" || event.event === "done";
      const chunk = extractCozeChunk(event);

      if (chunk) {
        if (!hasReplacedInitialContent) {
          updateMessageContent(agentMessageId, chunk);
          hasReplacedInitialContent = true;
        } else {
          appendAgentChunk(agentMessageId, chunk);
        }
      }

      if (event.event === "error" && event.error) {
        updateMessageContent(agentMessageId, `Coze 返回错误：${JSON.stringify(event.error)}`);
      }

      if (event.event === "interrupt" && event.interrupt) {
        const fallback =
          (typeof event.content === "string" && event.content) ||
          (typeof event.message === "string" && event.message) ||
          "流程被中断，请稍后重试。";
        updateMessageContent(agentMessageId, fallback);
      }

      if (isDone) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === agentMessageId ? { ...msg, isNew: false } : msg
          )
        );
      }
    };
  };

  const triggerWorkflow = async (prompt: string, source: "mic" | "text", echoUser = true) => {
    const question = prompt.trim();
    if (!question || isCallingWorkflow) return;

    setShowChat(true);

    if (echoUser) {
      const userMessage: OutputMessage = {
        id: buildId(),
        type: "user",
        content: question,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);
    }

    const agentMessageId = buildId();
    setMessages((prev) => [
      ...prev,
      {
        id: agentMessageId,
        type: "agent",
        content:
          source === "mic"
            ? `正在向${currentAgent}发起语音提问...`
            : `正在向${currentAgent}提交问题...`,
        timestamp: new Date(),
        isNew: true,
      },
    ]);

    const controller = new AbortController();
    setAbortController(controller);
    setIsCallingWorkflow(true);

    try {
      await streamCozeWorkflow({
        question,
        metadata: { source },
        signal: controller.signal,
        onEvent: handleCozeEvent(agentMessageId),
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        updateMessageContent(agentMessageId, `响应已被中断`);
      } else {
        updateMessageContent(
          agentMessageId,
          `调用 Coze 失败：${error instanceof Error ? error.message : "未知错误"}`
        );
      }
    } finally {
      setIsCallingWorkflow(false);
      setAbortController(null);
    }
  };

  const handleSendMessage = async () => {
    if (isCallingWorkflow) return;
    const question = inputMessage.trim();
    if (!question) return;
    setInputMessage("");

    if (question === "拓展资料") {
      const userMessage: OutputMessage = {
        id: buildId(),
        type: "user",
        content: question,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);

      const agentMessage: OutputMessage = {
        id: buildId(),
        type: "agent",
        content: "以下是拓展资料的二维码：",
        imageUrl: qrcode,
        timestamp: new Date(),
        isNew: false,
      };
      setMessages((prev) => [...prev, agentMessage]);
      return;
    }

    await triggerWorkflow(question, "text", true);
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const stopOutput = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
    }
  };

  const isDigitalHumanMode =
    videoState.type === "digitalHumanStandby" ||
    (videoState.type === "content" &&
      (videoState.url.includes("8.mp4") ||
        videoState.url.includes("9.mp4") ||
        videoState.url.includes("10.mp4") ||
        videoState.url.includes("11.mp4")));

  const tiwenButtonLabel =
    digitalHumanPhase === "listening"
      ? "倾听中"
      : digitalHumanPhase === "thinking"
        ? "思考中"
        : "向史小纲提问";

  const handleVideoBottomButtonClick = useCallback(() => {
    if (isDigitalHumanMode) {
      handleTiwenButton();
    }
    // 非数字人模式下不打开对话框
  }, [isDigitalHumanMode, handleTiwenButton]);

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      <div className="fixed top-4 right-4 z-50 flex gap-2">
        <Button
          onClick={() => {
            if (!showChat) {
              resetConversation();
            } else {
              setShowChat(false);
            }
          }}
          className="shadow-lg transition-all duration-300 hover:scale-110"
          size="lg"
          variant="secondary"
        >
          {showChat ? (
            <>
              <X className="w-5 h-5 mr-2" />
              关闭对话
            </>
          ) : (
            <>
              <MessageSquare className="w-5 h-5 mr-2" />
              打开对话
            </>
          )}
        </Button>
        <Button
          onClick={handleFullscreen}
          className="shadow-lg transition-all duration-300 hover:scale-110"
          size="lg"
          variant={isFullscreen ? "destructive" : "secondary"}
        >
          {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
        </Button>
      </div>

      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-45"
        style={{ backgroundImage: `url(${greatWallBg})` }}
      />

      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-accent/5" />

      <header
        className="relative text-primary-foreground py-4 shadow-lg border-b-4 border-accent"
        style={{ background: "linear-gradient(135deg, hsl(0 65% 48%), hsl(10 70% 52%))" }}
      >
        <div className="container mx-auto px-6">
          <h1 className="text-2xl font-bold text-center flex items-center justify-center gap-3 font-siyuan mb-3">
            <div className="w-10 h-10 bg-accent rounded-full flex items-center justify-center">
              <span className="text-2xl">📚</span>
            </div>
            你的历史教育小助手：{currentAgent}
          </h1>

          {/* 上方按钮已隐藏，使用键盘 1-9 操作 */}
        </div>
      </header>

      <main
        className={`relative px-6 overflow-hidden ${
          isFullscreen ? "py-8 flex items-center h-[calc(100vh-88px)]" : "py-4 h-[calc(100vh-88px)]"
        }`}
      >
        <div
          className={`w-full h-full ${showChat ? "grid lg:grid-cols-[1fr,320px] gap-6" : "max-w-6xl mx-auto"}`}
        >
          <div className="flex flex-col h-full">
            {/* 视频区域 + 下方提问按钮（参考 AI-teacher 布局：按钮紧靠视频） */}
            <div className="flex-1 w-full relative">
              {/* 初始屏：展示总问题.png；点击总问题按钮后转为待机视频 */}
              {isInitialTotalQuestionScreen ? (
                <div className="relative w-full aspect-[16/9] max-w-[1100px] mx-auto rounded-2xl overflow-hidden bg-card">
                  <img
                    src="/videos/总问题.png"
                    alt="总问题"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <VideoPlayer
                  agentName={currentAgent}
                  videoUrl={videoUrl}
                  loop={videoLoop}
                  isFullscreen={isFullscreen}
                  onVideoEnd={handleVideoEnd}
                />
              )}

              {/* 总问题浮层 - 进入视频模式后，点击总问题按钮全屏展示/关闭 */}
              {!isInitialTotalQuestionScreen && showTotalQuestion && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 cursor-pointer"
                  onClick={handleTotalQuestionToggle}
                  onKeyDown={(e) => e.key === "Enter" && handleTotalQuestionToggle()}
                  role="button"
                  tabIndex={0}
                  aria-label="点击关闭总问题"
                >
                  <img
                    src="/videos/总问题.png"
                    alt="总问题"
                    className="max-w-full max-h-full w-auto h-auto object-contain"
                  />
                </div>
              )}

              {/* 向史小纲提问按钮 - 紧靠视频下方，参考 AI-teacher 位置逻辑 */}
              <div className="mt-3 flex justify-center flex-shrink-0">
                <Button
                  onClick={handleVideoBottomButtonClick}
                  disabled={isDigitalHumanMode && digitalHumanPhase === "thinking"}
                  className="w-full max-w-md h-16 rounded-full bg-[#E43A3A] hover:bg-[#d32f2f] text-white font-bold text-xl shadow-[0_4px_12px_rgba(0,0,0,0.3)] hover:scale-[1.02] transition-all"
                  size="lg"
                >
                  <div className="flex items-center justify-center gap-3">
                    <Mic className="w-7 h-7" />
                    <span>{tiwenButtonLabel}</span>
                  </div>
                </Button>
              </div>
            </div>
          </div>

          {showChat && (
            <div className="flex flex-col gap-3 h-full">
              <div className="h-[500px] overflow-hidden border border-border/30 rounded-xl bg-card">
                <OutputPanel
                  agentName={currentAgent}
                  isRecording={false}
                  messages={messages}
                />
              </div>

              <div className="flex gap-2 flex-shrink-0">
                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  placeholder="输入消息..."
                  className="flex-1"
                  disabled={isCallingWorkflow}
                />
                {isCallingWorkflow ? (
                  <Button
                    onClick={stopOutput}
                    size="lg"
                    className="px-6 bg-destructive hover:bg-destructive/90 transition-all duration-300 hover:scale-105 shadow-lg"
                  >
                    <X className="w-5 h-5" />
                    停止输出
                  </Button>
                ) : (
                  <Button
                    onClick={handleSendMessage}
                    size="lg"
                    className="px-6"
                    disabled={isCallingWorkflow}
                  >
                    <Send className="w-5 h-5" />
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default Index;
