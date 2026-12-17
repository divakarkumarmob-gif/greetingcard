import React, { useState } from 'react';
import { Heart, Sparkles } from 'lucide-react';
import { LeftKissingButterflies } from './ButterflySwarm';

interface ComplimentsPageProps {
  title: string;
  compliments: [string, string, string, string];
  pageIndex: number;
  isActive: boolean;
  onHeartTap: () => void;
}

const HEART_TINTS = ['#fb7185', '#f472b6', '#c084fc', '#fb923c'];

export const ComplimentsPage: React.FC<ComplimentsPageProps> = ({
  title,
  compliments,
  pageIndex,
  isActive,
  onHeartTap,
}) => {
  const [revealed, setRevealed] = useState<[boolean, boolean, boolean, boolean]>([
    false,
    false,
    false,
    false,
  ]);

  const toggleHeart = (e: React.MouseEvent, idx: number) => {
    e.stopPropagation();
    onHeartTap();
    setRevealed((prev) => {
      const next = [...prev] as [boolean, boolean, boolean, boolean];
      next[idx] = !next[idx];
      return next;
    });
  };

  return (
    <div className="love-left-compliments-page">
      <div className="compliments-header">
        <Sparkles size={14} color="#be185d" />
        <span>{title || 'Tap each heart ♥'}</span>
      </div>

      <div className="compliments-grid">
        {compliments.map((text, idx) => {
          const isOpen = revealed[idx];
          const color = HEART_TINTS[idx % HEART_TINTS.length];
          return (
            <button
              key={idx}
              type="button"
              className={`compliment-heart-card ${isOpen ? 'is-revealed' : ''}`}
              onClick={(e) => toggleHeart(e, idx)}
              style={{ '--heart-accent': color } as React.CSSProperties}
              aria-label={`Reveal compliment ${idx + 1}`}
            >
              {isOpen ? (
                <span className="compliment-revealed-text">{text}</span>
              ) : (
                <span className="compliment-locked-inner">
                  <Heart size={20} fill={color} color={color} className="pulse-heart-icon" />
                  <span className="compliment-tap-lbl">Tap ♥</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      <LeftKissingButterflies pageIndex={pageIndex} isActive={isActive} />
    </div>
  );
};
