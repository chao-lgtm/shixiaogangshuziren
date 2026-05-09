import { useEffect, useState, useRef } from 'react';
import { ttsService } from '@/lib/tts';

interface TypewriterProps {
  text: string;
  speed?: number; // 每个字符的打字速度（毫秒）
  className?: string;
  onUpdate?: () => void; // 每次更新文本时的回调
  enableTyping?: boolean; // 是否启用打字效果
  enableTTS?: boolean; // 是否启用TTS
}

const Typewriter = ({ 
  text, 
  speed = 30, 
  className = '', 
  onUpdate, 
  enableTyping = true,
  enableTTS = false 
}: TypewriterProps) => {
  const [displayedText, setDisplayedText] = useState(enableTyping ? '' : text);
  const [currentIndex, setCurrentIndex] = useState(enableTyping ? 0 : text.length);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isAudioReady, setIsAudioReady] = useState(false);
  const audioPlayedRef = useRef(false);
  const textRef = useRef(text);

  // 重置状态当文本改变时
  useEffect(() => {
    setDisplayedText('');
    setCurrentIndex(0);
    setIsSpeaking(false);
    setIsAudioReady(false);
    audioPlayedRef.current = false;
    textRef.current = text;
    // 停止当前TTS播放
    ttsService.stop();

    // 对完整文本执行单次TTS调用
    if (enableTTS && text) {
      ttsService.speak(text, () => {
        setIsSpeaking(false);
      });
      // 标记音频已准备好
      setIsAudioReady(true);
    }
  }, [text, enableTTS]);

  // 打字机效果和TTS同步
  useEffect(() => {
    // 如果还没有显示完所有文本
    if (currentIndex < text.length) {
      // 设置定时器，逐个添加字符
      const timer = setTimeout(() => {
        setDisplayedText(prev => prev + text[currentIndex]);
        setCurrentIndex(prev => prev + 1);
        // 触发更新回调
        if (onUpdate) {
          onUpdate();
        }
      }, speed);

      return () => clearTimeout(timer);
    }
  }, [currentIndex, text, speed, onUpdate]);

  // 当音频准备好且打字机开始输出时，播放完整音频
  useEffect(() => {
    if (!enableTTS) return;

    // 当打字机开始输出第一个字符且音频已准备好时，播放完整音频
    if (currentIndex > 0 && isAudioReady && !audioPlayedRef.current) {
      // 重新播放完整音频
      ttsService.speak(textRef.current, () => {
        setIsSpeaking(false);
      });
      setIsSpeaking(true);
      audioPlayedRef.current = true;
    }
  }, [currentIndex, isAudioReady, enableTTS]);

  return (
    <span className={className}>
      {displayedText}
    </span>
  );
};

export default Typewriter;