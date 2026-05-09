import { useEffect, useRef, useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import Typewriter from "./Typewriter";

export interface OutputMessage {
  id: string;
  type: "user" | "agent";
  content: string;
  imageUrl?: string;
  timestamp: Date;
  isNew?: boolean;
}

interface OutputPanelProps {
  agentName: string;
  isRecording: boolean;
  messages: OutputMessage[];
}

const OutputPanel = ({ agentName, isRecording, messages }: OutputPanelProps) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  // 滚动到底部的函数
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 当消息变化时滚动到底部
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 处理打字机效果更新时的滚动
  const handleTypewriterUpdate = () => {
    // 在下一个渲染周期后滚动到底部
    setTimeout(() => {
      scrollToBottom();
    }, 100);
  };

  // 处理图片点击放大
  const handleImageClick = (imageUrl: string) => {
    setZoomedImage(imageUrl);
  };

  // 关闭放大图片
  const handleCloseZoom = () => {
    setZoomedImage(null);
  };

  return (
    <div className="h-full flex flex-col">
      {/* 顶部控制栏 */}
      <div className="px-6 py-3 border-b border-border/50 bg-primary/5">
        <h2 className="text-lg font-semibold text-foreground">对话记录</h2>
        <p className="text-xs text-muted-foreground mt-1">与 {agentName} 的实时交流</p>
      </div>

      {/* 对话内容区 */}
      <div className="flex-1">
        <ScrollArea 
          className="flex-1" 
          style={{ 
            height: '350px',
            overflow: 'auto'
          }}
          ref={contentRef}
        >
          <div className="p-6">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start ${message.type === "user" ? "justify-end" : "justify-start"} mb-4`}
              >
                <div className={`max-w-[85%] ${message.type === "user" ? "bg-primary text-primary-foreground" : "bg-muted/60 text-foreground border border-border/30"} rounded-2xl px-4 py-3`}>
                  {message.type === "agent" ? (
                    <Typewriter 
                      text={message.content} 
                      onUpdate={handleTypewriterUpdate}
                      enableTyping={message.isNew || false}
                    />
                  ) : (
                    message.content
                  )}
                  
                  {/* 显示图片 */}
                  {message.imageUrl && (
                    <div className="mt-3">
                      <img
                        src={message.imageUrl}
                        alt="拓展资料二维码"
                        className="max-w-full h-auto rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => handleImageClick(message.imageUrl!)}
                        onError={(e) => {
                          // 图片加载失败时显示错误提示
                          const target = e.target as HTMLImageElement;
                          target.style.display = "none";
                          const errorDiv = document.createElement("div");
                          errorDiv.className = "text-sm text-red-500 mt-2";
                          errorDiv.textContent = "图片加载失败";
                          target.parentNode?.appendChild(errorDiv);
                        }}
                      />
                    </div>
                  )}
                  
                  <p className={`text-[11px] mt-2 ${message.type === "user" ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                    {new Date(message.timestamp).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))}
            {/* 用于自动滚动到最新消息的引用元素 */}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
      </div>

      {/* 底部固定区域 */}
      <div className="px-6 py-3 bg-background/80">
        {isRecording && (
          <div className="flex justify-start">
            <div className="bg-muted/60 rounded-2xl px-4 py-3 border border-border/30">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse"></div>
                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse delay-75"></div>
                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse delay-150"></div>
                </div>
                <p className="text-xs text-muted-foreground">正在聆听...</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 图片放大模态框 */}
      {zoomedImage && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="relative max-w-4xl max-h-[90vh] w-full">
            {/* 关闭按钮 */}
            <Button
              onClick={handleCloseZoom}
              size="icon"
              variant="destructive"
              className="absolute top-2 right-2 z-10 bg-black/50 hover:bg-black/70"
            >
              <X className="w-6 h-6" />
            </Button>
            
            {/* 放大图片 */}
            <img
              src={zoomedImage}
              alt="放大图片"
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
              onError={(e) => {
                // 图片加载失败时显示错误提示
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
                const errorDiv = document.createElement("div");
                errorDiv.className = "text-white text-center py-10";
                errorDiv.textContent = "图片加载失败";
                target.parentNode?.appendChild(errorDiv);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default OutputPanel;