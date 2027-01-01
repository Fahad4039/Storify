"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Sparkles, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface BlogAiReaderProps {
  /** CSS selector for the article body container */
  targetSelector?: string;
}

/**
 * Floating bottom-right AI Read-Aloud control for Blog posts:
 * - Play/Pause icon button + rounded frosted Auto-Play pill.
 * - Reads the article aloud via Web Speech API and highlights words live
 *   word-by-word in real time (with smooth fallback cadence on mobile browsers).
 */
export function BlogAiReader({ targetSelector = ".article-body" }: BlogAiReaderProps) {
  const [status, setStatus] = useState<"idle" | "playing" | "paused">("idle");
  const [supported, setSupported] = useState(true);
  const wordsRef = useRef<HTMLSpanElement[]>([]);
  const activeIdxRef = useRef<number>(-1);
  const wordOffsetsRef = useRef<number[]>([]);
  const fullTextRef = useRef<string>("");
  const fallbackTimerRef = useRef<number | null>(null);
  const gotBoundaryRef = useRef<boolean>(false);

  const clearHighlight = useCallback(() => {
    if (activeIdxRef.current >= 0) {
      const prev = wordsRef.current[activeIdxRef.current];
      if (prev) {
        prev.classList.remove(
          "bg-black",
          "text-white",
          "dark:bg-white",
          "dark:text-black",
          "rounded",
          "px-1",
          "py-0.5",
          "transition-colors",
        );
      }
      activeIdxRef.current = -1;
    }
  }, []);

  const highlightWordAt = useCallback(
    (index: number) => {
      if (index < 0 || index >= wordsRef.current.length) return;
      if (activeIdxRef.current === index) return;
      clearHighlight();
      const span = wordsRef.current[index];
      if (!span) return;
      span.classList.add(
        "bg-black",
        "text-white",
        "dark:bg-white",
        "dark:text-black",
        "rounded",
        "px-1",
        "py-0.5",
        "transition-colors",
      );
      activeIdxRef.current = index;
      const rect = span.getBoundingClientRect();
      if (rect.top < 96 || rect.bottom > window.innerHeight - 110) {
        span.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    },
    [clearHighlight],
  );

  const prepareWords = useCallback(() => {
    const container = document.querySelector(targetSelector);
    if (!container) return false;

    const existing = container.querySelectorAll<HTMLSpanElement>("span[data-ai-word]");
    if (existing.length > 0) {
      wordsRef.current = Array.from(existing);
    } else {
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      const textNodes: Text[] = [];
      let current = walker.nextNode();
      while (current) {
        const parentTag = current.parentElement?.tagName;
        if (
          current.nodeValue &&
          current.nodeValue.trim().length > 0 &&
          parentTag !== "SCRIPT" &&
          parentTag !== "STYLE" &&
          parentTag !== "CODE" &&
          parentTag !== "PRE"
        ) {
          textNodes.push(current as Text);
        }
        current = walker.nextNode();
      }

      const spans: HTMLSpanElement[] = [];
      let wordIndex = 0;
      for (const node of textNodes) {
        const parts = (node.nodeValue || "").split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            const span = document.createElement("span");
            span.dataset.aiWord = String(wordIndex++);
            span.textContent = part;
            spans.push(span);
            frag.appendChild(span);
          }
        }
        node.parentNode?.replaceChild(frag, node);
      }
      wordsRef.current = spans;
    }

    const offsets: number[] = [];
    const pieces: string[] = [];
    let cursor = 0;
    for (const span of wordsRef.current) {
      const word = (span.textContent || "").trim();
      offsets.push(cursor);
      pieces.push(word);
      cursor += word.length + 1;
    }
    wordOffsetsRef.current = offsets;
    fullTextRef.current = pieces.join(" ");
    return wordsRef.current.length > 0;
  }, [targetSelector]);

  const stopFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const stopReading = useCallback(() => {
    stopFallbackTimer();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    clearHighlight();
    setStatus("idle");
  }, [clearHighlight, stopFallbackTimer]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
    }
    return () => {
      stopFallbackTimer();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopFallbackTimer]);

  const startReadingFrom = useCallback(
    (startWordIndex = 0) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      if (!prepareWords()) return;

      window.speechSynthesis.cancel();
      stopFallbackTimer();
      gotBoundaryRef.current = false;

      const startOffset = wordOffsetsRef.current[startWordIndex] ?? 0;
      const textToSpeak = fullTextRef.current.slice(startOffset);
      if (!textToSpeak.trim()) return;

      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        setStatus("playing");
        highlightWordAt(startWordIndex);
        // Mobile browsers sometimes omit onboundary; gentle fallback keeps highlight moving smoothly
        let fallbackIdx = startWordIndex;
        fallbackTimerRef.current = window.setInterval(() => {
          if (gotBoundaryRef.current) {
            stopFallbackTimer();
            return;
          }
          fallbackIdx += 1;
          if (fallbackIdx < wordsRef.current.length) {
            highlightWordAt(fallbackIdx);
          } else {
            stopFallbackTimer();
          }
        }, 360);
      };

      utterance.onboundary = (event) => {
        if (typeof event.charIndex !== "number") return;
        gotBoundaryRef.current = true;
        stopFallbackTimer();
        const absoluteChar = startOffset + event.charIndex;
        const offsets = wordOffsetsRef.current;
        let lo = 0;
        let hi = offsets.length - 1;
        let found = 0;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (offsets[mid] <= absoluteChar) {
            found = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        highlightWordAt(found);
      };

      utterance.onend = () => {
        stopFallbackTimer();
        clearHighlight();
        setStatus("idle");
      };

      utterance.onerror = () => {
        stopFallbackTimer();
        clearHighlight();
        setStatus("idle");
      };

      window.speechSynthesis.speak(utterance);
    },
    [clearHighlight, highlightWordAt, prepareWords, stopFallbackTimer],
  );

  const handleToggle = () => {
    if (!supported) return;
    if (status === "idle") {
      startReadingFrom(0);
    } else if (status === "playing") {
      stopFallbackTimer();
      window.speechSynthesis.pause();
      setStatus("paused");
    } else if (status === "paused") {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setStatus("playing");
      } else {
        startReadingFrom(Math.max(0, activeIdxRef.current));
      }
    }
  };

  if (!supported) return null;

  const isPlaying = status === "playing";

  return (
    <div className="fixed bottom-5 right-4 z-40 flex items-center gap-2 sm:bottom-6 sm:right-6">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isPlaying ? "Pause reading" : "Auto-play article"}
        className={cn(
          "inline-flex h-11 items-center gap-2 rounded-full border border-border/60 bg-background/80 px-4 text-xs font-semibold text-foreground shadow-lg backdrop-blur-xl transition-all hover:bg-background/95 active:scale-95 dark:border-white/15 dark:bg-zinc-900/80",
        )}
      >
        {isPlaying ? (
          <Volume2 className="h-3.5 w-3.5 animate-pulse text-emerald-500" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 text-foreground/80" />
        )}
        <span>{isPlaying ? "Reading..." : status === "paused" ? "Paused" : "Auto-Play"}</span>
      </button>

      <button
        type="button"
        onClick={handleToggle}
        onDoubleClick={stopReading}
        aria-label={isPlaying ? "Pause audio" : "Play audio"}
        className="grid h-11 w-11 place-items-center rounded-full bg-black text-white shadow-lg transition-transform hover:bg-black/90 active:scale-95 dark:bg-white dark:text-black dark:hover:bg-white/90"
      >
        {isPlaying ? (
          <Pause className="h-4.5 w-4.5 fill-current" />
        ) : (
          <Play className="ml-0.5 h-4.5 w-4.5 fill-current" />
        )}
      </button>
    </div>
  );
}
