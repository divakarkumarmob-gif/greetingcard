import React, { useEffect, useMemo, useRef, useState } from 'react';

interface LiveHandwritingTextProps {
  text: string;
  isActive: boolean;
  isEditing?: boolean;
  className?: string;
  startDelayMs?: number;
  charDelayMs?: number;
  showNib?: boolean;
}

function splitGraphemes(input: string): string[] {
  if (!input) return [];
  const Seg = (
    Intl as unknown as {
      Segmenter?: new (
        locale?: string,
        options?: { granularity: 'grapheme' },
      ) => { segment: (s: string) => Iterable<{ segment: string }> };
    }
  ).Segmenter;
  if (Seg) {
    const segmenter = new Seg(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(input), (item) => item.segment);
  }
  return Array.from(input);
}

/**
 * Reveals written notebook text character-by-character (grapheme-safe for Hindi & emojis)
 * right as the page flips into view, with a gentle moving ink nib while writing.
 */
export const LiveHandwritingText: React.FC<LiveHandwritingTextProps> = ({
  text,
  isActive,
  isEditing = false,
  className = '',
  startDelayMs = 340,
  charDelayMs = 85,
  showNib = true,
}) => {
  const clusters = useMemo(() => splitGraphemes(text), [text]);
  const total = clusters.length;
  const [visibleCount, setVisibleCount] = useState<number>(0);
  const wasActiveRef = useRef<boolean>(false);
  const prevTextRef = useRef<string>(text);
  const isEditingRef = useRef<boolean>(isEditing);
  isEditingRef.current = isEditing;

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!isActive || total === 0) {
      wasActiveRef.current = false;
      prevTextRef.current = text;
      setVisibleCount(0);
      return undefined;
    }

    const textEditedLive =
      wasActiveRef.current && isEditingRef.current && prevTextRef.current !== text;
    wasActiveRef.current = true;
    prevTextRef.current = text;

    if (reducedMotion || textEditedLive) {
      setVisibleCount(total);
      return undefined;
    }

    setVisibleCount(0);
    const msPerCluster =
      total > 180
        ? Math.max(55, Math.floor(11000 / total))
        : total > 90
          ? Math.round(charDelayMs * 0.8)
          : charDelayMs;
    let intervalId = 0;

    const delayTimer = window.setTimeout(() => {
      setVisibleCount(1);
      if (total <= 1) return;
      intervalId = window.setInterval(() => {
        setVisibleCount((prev) => {
          const next = prev + 1;
          if (next >= total) {
            window.clearInterval(intervalId);
            return total;
          }
          return next;
        });
      }, msPerCluster);
    }, startDelayMs);

    return () => {
      window.clearTimeout(delayTimer);
      window.clearInterval(intervalId);
    };
  }, [charDelayMs, isActive, startDelayMs, text, total]);

  const isWriting = isActive && total > 0 && visibleCount < total;
  const rendered = isActive ? clusters.slice(0, visibleCount).join('') : '';

  return (
    <p className={className} aria-label={text}>
      {rendered}
      {isWriting && showNib && (
        <span className="live-writing-heart-cursor" aria-hidden="true">
          <svg viewBox="0 0 24 22" width="14" height="13" focusable="false">
            <path
              d="M12 20.4C11.5 20 2 13.3 2 6.8C2 3.6 4.5 1.2 7.6 1.2C9.5 1.2 11.2 2.2 12 3.7C12.8 2.2 14.5 1.2 16.4 1.2C19.5 1.2 22 3.6 22 6.8C22 13.3 12.5 20 12 20.4Z"
              fill="#e11d48"
              stroke="#ffffff"
              strokeWidth="1.4"
            />
          </svg>
        </span>
      )}
    </p>
  );
};
