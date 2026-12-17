import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Award,
  Flame,
  Heart,
  ImagePlus,
  RotateCcw,
  Sparkles,
  Star,
  Ticket,
  Zap,
} from 'lucide-react';
import {
  ALL_MONTHS,
  COVER_THEMES,
  LOVE_COVER_STYLES,
  LoveSpreadItem,
  PassportCardData,
} from '../types/card';
import { DEFAULT_COMPLIMENTS } from '../data/presets';
import { LeftKissingButterflies, RightPageButterfly } from './ButterflySwarm';
import { ComplimentsPage } from './ComplimentsPage';
import { HalftoneIcon } from './HalftoneIcon';
import { LiveHandwritingText } from './LiveHandwritingText';
import { SunburstChart } from './SunburstChart';

export const PASSPORT_SPREAD_TITLES = [
  'Opening Passport',
  'Identity & Stamps',
  'Big Milestones',
  'Momentum & Moments',
  'Highlights & Traits',
  'Rhythm & Streaks',
  'Ready for What’s Next',
  'Your Gift Awaits',
];

interface PassportBookProps {
  data: PassportCardData;
  spread: number;
  isMobile?: boolean;
  mobileStep?: number;
  mobileMaxStep?: number;
  mobileFocusSide?: 'left' | 'right';
  onMobileStepChange?: (next: number) => void;
  onGoToSpread: (next: number) => void;
  onOpenGift: () => void;
  onHeartTap?: () => void;
  onToggleMonth?: (month: string) => void;
  isEditing?: boolean;
}

function renderMultiline(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, i) => (
    <React.Fragment key={i}>
      {line}
      {i < lines.length - 1 && <br />}
    </React.Fragment>
  ));
}

function makeMrzSlug(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '<')
    .slice(0, 18)
    .padEnd(18, '<');
}

const STAMP_ROTATIONS = [-9, 6, -4, 8, -7, 5, -6, 9, -5, 7, -8, 4];
const SKILL_COLORS = ['#ef4444', '#2563eb', '#f59e0b', '#10b981'];
const STREAK_BARS = [42, 68, 54, 82, 95, 74, 61];

export const PassportBook: React.FC<PassportBookProps> = ({
  data,
  spread,
  isMobile = false,
  mobileStep = 0,
  mobileMaxStep = 7,
  mobileFocusSide = 'right',
  onMobileStepChange,
  onGoToSpread,
  onOpenGift,
  onHeartTap,
  onToggleMonth,
  isEditing = false,
}) => {
  const isAlbum = data.occasion === 'album';
  const isNotebook = data.occasion === 'love' || isAlbum;
  const theme = COVER_THEMES[data.cover.coverColor];
  const loveCover = LOVE_COVER_STYLES[data.loveDetails.coverStyle];
  const loveSpreads = data.loveDetails.spreads;
  const totalLeaves = isNotebook ? loveSpreads.length + 1 : 7;

  const prevSpreadRef = useRef(spread);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeHandledRef = useRef<boolean>(false);
  const [activeLeaf, setActiveLeaf] = useState<number | null>(null);

  const pendingLeaf =
    prevSpreadRef.current !== spread
      ? spread > prevSpreadRef.current
        ? prevSpreadRef.current
        : spread
      : null;
  const turningLeaf = pendingLeaf ?? activeLeaf;

  useLayoutEffect(() => {
    const prev = prevSpreadRef.current;
    if (prev !== spread) {
      const movedLeaf = spread > prev ? prev : spread;
      setActiveLeaf(movedLeaf);
      prevSpreadRef.current = spread;
      const timer = window.setTimeout(() => setActiveLeaf(null), isMobile ? 520 : 860);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [spread, isMobile]);

  const getLeafStyle = (index: number): React.CSSProperties => {
    const isTurning = turningLeaf === index;
    const isFlipped = index < spread;
    const isBuriedMobile = isMobile && Math.abs(index - spread) > 1 && !isTurning;
    const zIndex = isTurning ? 80 : isFlipped ? index + 2 : totalLeaves - index + 10;
    const stackZ = isTurning
      ? (totalLeaves + 3) * 1.5
      : isFlipped
        ? (index + 1) * 1.5
        : (totalLeaves - index) * 1.5;

    return {
      zIndex,
      transform: `translateZ(${stackZ}px) rotateY(${isFlipped ? -180 : 0}deg)`,
      ...(isBuriedMobile ? { visibility: 'hidden' } : {}),
    };
  };

  const handleNext = () => {
    if (isMobile) return;
    if (spread < totalLeaves) onGoToSpread(spread + 1);
  };

  const handlePrev = () => {
    if (isMobile) return;
    if (spread > 0) onGoToSpread(spread - 1);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isMobile || e.touches.length !== 1) return;
    swipeHandledRef.current = false;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isMobile || !touchStartRef.current || !onMobileStepChange) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - touchStartRef.current.x;
    const dy = endY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      swipeHandledRef.current = true;
      if (dx < 0) {
        onMobileStepChange(mobileStep + 1);
      } else {
        onMobileStepChange(mobileStep - 1);
      }
    }
  };

  const handleMobileStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMobile || !onMobileStepChange) return;
    if (swipeHandledRef.current) {
      swipeHandledRef.current = false;
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('button:not(.month-stamp)') || target.closest('a')) return;

    if (mobileStep === 0) {
      onMobileStepChange(1);
      return;
    }
    if (mobileStep === mobileMaxStep) {
      onMobileStepChange(mobileStep - 1);
      return;
    }

    const ratio = e.clientX / window.innerWidth;
    if (ratio < 0.36) {
      onMobileStepChange(mobileStep - 1);
    } else {
      onMobileStepChange(mobileStep + 1);
    }
  };

  const mobileStageClass = isMobile
    ? mobileFocusSide === 'right'
      ? 'is-mobile-focus-right'
      : 'is-mobile-focus-left'
    : '';

  const firstName = data.identity.recipientName.trim().split(/\s+/)[0] || 'FRIEND';

  /* ============================================================
     MODE A: DYNAMIC NOTEBOOK (Love Letter & Photo Album)
     Front Cover -> N Spreads (Left: Blank/Quote/Hearts/Photo | Right: Lined or Photo+Lined) -> Back Cover
     ============================================================ */
  if (isNotebook) {
    const coverStyle = data.loveDetails.coverStyle;
    const RIGHT_THEMES: { bg: string; variant: 'pink' | 'blue' | 'sunset' }[] = [
      { bg: '/love/page-pink-sunrise.jpg', variant: 'pink' },
      { bg: '/love/page-sky-meadow.jpg', variant: 'blue' },
      { bg: '/love/page-sunset-mountains.jpg', variant: 'sunset' },
    ];

    const renderLeftPage = (item: LoveSpreadItem, index: number, isActive: boolean) => {
      const isLeftShowing = isActive || turningLeaf === index;
      const isLeftFocused = isActive && (!isMobile || mobileFocusSide === 'left');

      if (item.leftType === 'blank') {
        return (
          <div className="love-left-blank">
            {isLeftShowing && (
              <div className="blank-bokeh-layer" aria-hidden="true">
                <span className="bk bk-1" />
                <span className="bk bk-2" />
                <span className="bk bk-3" />
                <span className="bk bk-4" />
                <span className="bk-petal bp-1">❀</span>
                <span className="bk-petal bp-2">♥</span>
                <span className="bk-petal bp-3">❀</span>
              </div>
            )}
            <LeftKissingButterflies pageIndex={index} isActive={isLeftFocused} />
          </div>
        );
      }

      if (item.leftType === 'photo') {
        return (
          <div className="love-left-photo-page">
            {item.leftPhoto ? (
              <div className="page6-photo-frame">
                <img
                  src={item.leftPhoto}
                  alt={`Memory ${index + 1}`}
                  className="page6-photo-img"
                  decoding="async"
                  draggable={false}
                />
              </div>
            ) : (
              <div className="photo-empty-placeholder">
                <Heart size={28} />
                <span>Add your photo in Edit Card</span>
              </div>
            )}
            {item.leftText.trim().length > 0 && (
              <LiveHandwritingText
                text={item.leftText}
                isActive={isLeftFocused}
                isEditing={isEditing}
                className="blank-white-text"
              />
            )}
            <LeftKissingButterflies pageIndex={index} isActive={isLeftFocused} />
          </div>
        );
      }

      if (item.leftType === 'compliments') {
        return (
          <ComplimentsPage
            title={item.leftText}
            compliments={item.compliments ?? DEFAULT_COMPLIMENTS}
            pageIndex={index}
            isActive={isLeftFocused}
            onHeartTap={() => onHeartTap?.()}
          />
        );
      }

      // leftType === 'quote' -> romantic lovely lines + floating animated hearts/petals
      return (
        <div className="love-left-quote-page">
          {isLeftShowing && (
            <div className="quote-floating-hearts" aria-hidden="true">
              <span className="fh fh-1">♥</span>
              <span className="fh fh-2">❀</span>
              <span className="fh fh-3">♥</span>
              <span className="fh fh-4">❀</span>
            </div>
          )}
          <div className="quote-card-inner">
            <div className="quote-ornament">❦</div>
            <LiveHandwritingText
              text={item.leftText}
              isActive={isLeftFocused}
              isEditing={isEditing}
              className="quote-script-text"
            />
            <div className="quote-heart-divider" aria-hidden="true">
              <span />
              <Heart size={13} fill="#be185d" color="#be185d" />
              <span />
            </div>
          </div>
          <LeftKissingButterflies pageIndex={index} isActive={isLeftFocused} />
        </div>
      );
    };

    const renderRightLinedPage = (item: LoveSpreadItem, index: number, isActive: boolean) => {
      const style = RIGHT_THEMES[index % RIGHT_THEMES.length];
      const hasTopPhotoSlot = isAlbum || Boolean(item.rightPhoto);
      const senderPhoto = data.loveDetails.senderPhoto;
      const senderOpacity = data.loveDetails.senderPhotoOpacity ?? 0.22;
      const isRightFocused = isActive && (!isMobile || mobileFocusSide === 'right');
      return (
        <>
          <img
            src={style.bg}
            alt={`Page ${index + 1} lined stationery`}
            className="stationery-bg"
            decoding="async"
            draggable={false}
          />
          {isRightFocused && (
            <>
              {/* Swaying cherry-blossom tree canopy & drifting sky clouds on the active page */}
              <img
                src={style.bg}
                alt=""
                aria-hidden="true"
                className="stationery-bg canopy-sway-top"
                decoding="async"
                draggable={false}
              />
              <img
                src={style.bg}
                alt=""
                aria-hidden="true"
                className={`stationery-bg clouds-drift-${style.variant}`}
                decoding="async"
                draggable={false}
              />
              {style.variant === 'sunset' && !isMobile && (
                <img
                  src={style.bg}
                  alt=""
                  aria-hidden="true"
                  className="stationery-bg canopy-sway-bottom"
                  decoding="async"
                  draggable={false}
                />
              )}
            </>
          )}
          {isRightFocused && (
            <div className={`stationery-ambient-layer is-${style.variant}`} aria-hidden="true">
              <div className={`living-sun-core sun-${style.variant}`}>
                <span className="sun-rays-ring" />
              </div>

              {/* Soft translucent drifting cloud puffs */}
              <span className="weather-cloud wc-1" />
              <span className="weather-cloud wc-2" />

              {/* Weather-specific lovely details */}
              {style.variant === 'blue' && <span className="meadow-breeze-glow" />}
              {style.variant === 'pink' && (
                <>
                  <span className="dawn-sparkle ds-1" />
                  <span className="dawn-sparkle ds-2" />
                  <span className="dawn-sparkle ds-3" />
                </>
              )}
              {style.variant === 'sunset' && (
                <>
                  <span className="sunset-firefly sf-1" />
                  <span className="sunset-firefly sf-2" />
                  <span className="sunset-firefly sf-3" />
                  <span className="sunset-firefly sf-4" />
                </>
              )}

              <span className="st-shimmer" />
              <span className="st-petal sp-1" />
              <span className="st-petal sp-2" />
              <span className="st-petal sp-3" />
            </div>
          )}
          {senderPhoto && (
            <div
              className="right-sender-watermark"
              style={{ opacity: senderOpacity }}
              aria-hidden="true"
            >
              <img
                src={senderPhoto}
                alt=""
                className="right-sender-watermark-img"
                decoding="async"
                draggable={false}
              />
            </div>
          )}
          <div
            className={`simple-lined-sheet is-${style.variant} ${
              hasTopPhotoSlot ? 'has-top-photo' : ''
            }`}
          >
            {hasTopPhotoSlot && (
              <div className="album-top-photo-wrap">
                {item.rightPhoto ? (
                  <div className="album-top-photo-frame">
                    <span className="album-photo-tape" aria-hidden="true" />
                    <img
                      src={item.rightPhoto}
                      alt={`Memory ${index + 1}`}
                      className="album-top-photo-img"
                      decoding="async"
                      draggable={false}
                    />
                  </div>
                ) : (
                  <div className="album-top-photo-empty">
                    <ImagePlus size={18} />
                    <span>Add small photo in Edit Card</span>
                  </div>
                )}
              </div>
            )}
            <div className={`simple-lined-area ${hasTopPhotoSlot ? 'album-lined-desc-area' : ''}`}>
              {item.rightText.trim().length > 0 && (
                <LiveHandwritingText
                  text={item.rightText}
                  isActive={isRightFocused}
                  isEditing={isEditing}
                  charDelayMs={115}
                  className="simple-lined-text"
                />
              )}
            </div>
          </div>
          <RightPageButterfly pageIndex={index} isActive={isRightFocused} />
        </>
      );
    };

    return (
      <div
        className={`book-stage is-love-edition ${spread === 0 ? 'is-closed-front' : ''} ${
          spread === totalLeaves ? 'is-closed-back' : ''
        } ${mobileStageClass}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={handleMobileStageClick}
      >
        <div className="book-container">
          <div className="book-desk-shadow" />
          {(spread === 0 || turningLeaf === 0) && (
            <div
              className={`front-cover-aura ${spread > 0 ? 'is-hidden' : ''}`}
              aria-hidden="true"
            />
          )}

          {Array.from({ length: totalLeaves }).map((_, leafIdx) => {
            const isFrontCover = leafIdx === 0;
            const isBackCover = leafIdx === totalLeaves - 1;
            const rightSpread = !isFrontCover ? loveSpreads[leafIdx - 1] : null;
            const leftSpread = !isBackCover ? loveSpreads[leafIdx] : null;
            const isBuriedMobile =
              isMobile && Math.abs(leafIdx - spread) > 1 && turningLeaf !== leafIdx;

            return (
              <div
                key={leafIdx}
                className={`book-leaf ${leafIdx < spread ? 'is-flipped' : ''} ${
                  turningLeaf === leafIdx ? 'is-turning' : ''
                }`}
                style={getLeafStyle(leafIdx)}
              >
                {isBuriedMobile ? (
                  <>
                    <div className="leaf-face leaf-front" />
                    <div className="leaf-face leaf-back" />
                  </>
                ) : (
                  <>
                    {/* FRONT FACE: Front Cover (leaf 0) OR Right Lined Writing Page (leaf >= 1) */}
                {isFrontCover ? (
                  <div
                    className={`leaf-face leaf-front love-cover-face style-${coverStyle}`}
                    onClick={handleNext}
                    role="button"
                    tabIndex={spread === 0 ? 0 : -1}
                    aria-label={isAlbum ? 'Open photo album book' : 'Open love letter book'}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleNext();
                      }
                    }}
                  >
                    {(spread === 0 || turningLeaf === 0) && (
                      <div className="front-cover-edge-ring" aria-hidden="true" />
                    )}
                    <img
                      src={loveCover.image}
                      alt={loveCover.name}
                      className="love-cover-bg"
                      decoding="async"
                      draggable={false}
                    />
                    {(spread === 0 || turningLeaf === 0) &&
                      (coverStyle === 'sunset-couple' || coverStyle === 'moonlit-bench') && (
                        <>
                          <img
                            src={loveCover.image}
                            alt=""
                            aria-hidden="true"
                            className={`love-cover-bg ${
                              coverStyle === 'sunset-couple'
                                ? 'canopy-sway-top'
                                : 'canopy-sway-left-tree'
                            }`}
                            decoding="async"
                            draggable={false}
                          />
                          <img
                            src={loveCover.image}
                            alt=""
                            aria-hidden="true"
                            className={`love-cover-bg ${
                              coverStyle === 'sunset-couple'
                                ? 'clouds-drift-cover-sunset'
                                : 'clouds-drift-cover-moon'
                            }`}
                            decoding="async"
                            draggable={false}
                          />
                          <div
                            className={`living-sun-core ${
                              coverStyle === 'sunset-couple'
                                ? 'sun-cover-sunset'
                                : 'sun-cover-moon'
                            }`}
                            aria-hidden="true"
                          >
                            <span className="sun-rays-ring" />
                          </div>
                          <div className="cover-weather-layer" aria-hidden="true">
                            <span className="weather-cloud wc-cover-1" />
                            <span className="weather-cloud wc-cover-2" />
                            {coverStyle === 'moonlit-bench' ? (
                              <>
                                <span className="night-star ns-1" />
                                <span className="night-star ns-2" />
                                <span className="night-star ns-3" />
                                <span className="night-star ns-4" />
                                <span className="sunset-firefly sf-1" />
                                <span className="sunset-firefly sf-2" />
                                <span className="sunset-firefly sf-3" />
                              </>
                            ) : (
                              <>
                                <span className="sunset-firefly sf-1" />
                                <span className="sunset-firefly sf-2" />
                                <span className="dawn-sparkle ds-2" />
                              </>
                            )}
                          </div>
                        </>
                      )}
                    <div className="cover-spine-crease" />
                    <div className={`love-cover-title-overlay pos-${coverStyle}`}>
                      <h1 className="love-calligraphy-title">{data.loveDetails.coverHeading}</h1>
                      <svg viewBox="0 0 180 24" className="love-flourish-svg" aria-hidden="true">
                        <path
                          d="M 10 12 Q 55 8, 82 12 M 98 12 Q 125 8, 170 12"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          fill="none"
                          strokeLinecap="round"
                        />
                        <path
                          d="M 90 17 C 84 11, 82 6, 86 4 C 89 3, 90 6, 90 7 C 90 6, 91 3, 94 4 C 98 6, 96 11, 90 17 Z"
                          fill="currentColor"
                        />
                      </svg>
                    </div>
                    <div className="cover-for-tag">
                      <span>Specially made for {data.identity.recipientName}</span>
                    </div>
                    <div className="cover-unlock-pill">
                      <Heart size={12} fill="#fff" color="#fff" />
                      <span>Tap to Unlock</span>
                    </div>
                  </div>
                ) : (
                  <div className="leaf-face leaf-front stationery-face" onClick={handleNext}>
                    {rightSpread &&
                      renderRightLinedPage(rightSpread, leafIdx - 1, spread === leafIdx)}
                  </div>
                )}

                {/* BACK FACE: Left Romantic Page (leaf < last) OR Matching Back Cover (last leaf) */}
                {isBackCover ? (
                  <div
                    className={`leaf-face leaf-back love-back-face style-${coverStyle}`}
                    onClick={handlePrev}
                  >
                    <img
                      src={loveCover.backImage}
                      alt={isAlbum ? 'Photo album back cover' : 'Love letter back cover'}
                      className="love-cover-bg"
                      draggable={false}
                    />
                    <div className="cover-spine-crease is-right" />

                    {coverStyle === 'sunset-couple' && (
                      <div className="love-back-heart-doodle pos-top" aria-hidden="true">
                        <svg width="42" height="36" viewBox="0 0 46 40">
                          <path
                            d="M23 34 C12 25, 5 18, 6 11 C7 5, 14 3, 20 8 C21.5 9.5, 22.4 11, 23 12 C23.6 11, 24.5 9.5, 26 8 C32 3, 39 5, 40 11 C41 18, 34 25, 23 34 Z"
                            fill="none"
                            stroke="#9f1239"
                            strokeWidth="2"
                            strokeLinecap="round"
                          />
                        </svg>
                      </div>
                    )}

                    {coverStyle === 'ribbon-lace' && (
                      <div className="love-back-heart-doodle pos-center" aria-hidden="true">
                        <svg width="110" height="44" viewBox="0 0 110 44">
                          <path
                            d="M 10 26 Q 32 22, 42 25 M 68 25 Q 80 22, 100 26"
                            stroke="#881337"
                            strokeWidth="1.5"
                            fill="none"
                          />
                          <path
                            d="M46 27 C41 21, 38 16, 41 12 C43 9, 47 10, 49 13 C51 10, 55 9, 57 12 C60 16, 57 21, 46 27 Z"
                            fill="none"
                            stroke="#881337"
                            strokeWidth="1.8"
                          />
                          <path
                            d="M62 23 C58 18, 56 14, 58 11 C60 9, 63 10, 64 12 C65 10, 68 9, 70 11 C72 14, 70 18, 62 23 Z"
                            fill="none"
                            stroke="#881337"
                            strokeWidth="1.6"
                          />
                        </svg>
                      </div>
                    )}

                    {coverStyle === 'leather-heart' && (
                      <div className="love-back-heart-doodle pos-center" aria-hidden="true">
                        <svg width="120" height="46" viewBox="0 0 120 46">
                          <path
                            d="M 10 24 L 30 24 L 36 14 L 42 32 L 48 24 L 54 24 M 66 24 L 110 24"
                            stroke="#9f1239"
                            strokeWidth="1.5"
                            fill="none"
                            strokeLinecap="round"
                          />
                          <path
                            d="M60 32 C52 25, 48 19, 50 14 C52 10, 57 10, 60 14 C63 10, 68 10, 70 14 C72 19, 68 25, 60 32 Z"
                            fill="none"
                            stroke="#9f1239"
                            strokeWidth="1.8"
                          />
                        </svg>
                      </div>
                    )}

                    <button
                      type="button"
                      className={`wax-seal-reveal-btn style-${coverStyle}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenGift();
                      }}
                    >
                      <Heart size={14} fill="#ffffff" color="#ffffff" />
                      <span>Break Wax Seal ♥</span>
                    </button>
                  </div>
                ) : (
                  <div className="leaf-face leaf-back love-left-face" onClick={handlePrev}>
                    {leftSpread && renderLeftPage(leftSpread, leafIdx, spread === leafIdx + 1)}
                  </div>
                )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ============================================================
     MODE B: PASSPORT GREETING CARD (New Year / Birthday / Friendship)
     ============================================================ */
  return (
    <div
      className={`book-stage ${spread === 0 ? 'is-closed-front' : ''} ${
        spread === totalLeaves ? 'is-back-reveal' : ''
      } ${mobileStageClass}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onClick={handleMobileStageClick}
      style={
        {
          '--cover-primary': theme.primary,
          '--cover-dark': theme.dark,
          '--cover-accent': theme.accent,
          '--cover-ink': theme.ink,
        } as React.CSSProperties
      }
    >
      <div
        className={`desk-hello-sticker ${spread <= 1 ? 'is-visible' : 'is-tucked'}`}
        aria-hidden="true"
      >
        <div className="hello-top">
          <span className="hello-big">{data.identity.stickerGreeting}</span>
          <span className="hello-sub">my name is</span>
        </div>
        <div className="hello-name">{firstName}</div>
      </div>

      <div className={`gift-reveal-card ${spread === totalLeaves ? 'is-revealed' : ''}`}>
        <div className="gift-card-inner">
          <div className="gift-card-top">
            <h2 className="gift-card-title">{renderMultiline(data.gift.promptTitle)}</h2>
            <span className="gift-card-edition">{renderMultiline(data.gift.editionCorner)}</span>
          </div>

          <div className="gift-card-art">
            <HalftoneIcon
              type="gift"
              size={146}
              color="#1e293b"
              secondaryColor="rgba(30,41,59,0.38)"
            />
          </div>

          <div className="gift-card-footer">
            <p className="gift-card-sub">{data.gift.giftSubtitle}</p>
            <div className="gift-card-actions">
              <button
                type="button"
                className="gift-cta-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenGift();
                }}
              >
                <Sparkles size={15} />
                <span>{data.gift.ctaLabel}</span>
              </button>
              <button
                type="button"
                className="gift-replay-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  onGoToSpread(0);
                }}
                title="Replay from Cover"
              >
                <RotateCcw size={14} />
                <span>Replay</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="book-container">
        <div className="book-desk-shadow" />
        <div
          className={`front-cover-aura ${spread > 0 ? 'is-hidden' : ''}`}
          aria-hidden="true"
        />

        {/* LEAF 0: Front Cover <-> Spread 1 Left (Identity) */}
        <div
          className={`book-leaf ${0 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 0 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(0)}
        >
          <div
            className="leaf-face leaf-front cover-face"
            onClick={handleNext}
            role="button"
            tabIndex={spread === 0 ? 0 : -1}
            aria-label="Open passport greeting card"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleNext();
              }
            }}
          >
            <div className="front-cover-edge-ring" aria-hidden="true" />
            <div className="cover-stitch" />
            <div className="cover-spine-crease" />
            <div className="cover-header">
              <span className="cover-top-label">{data.cover.topLabel}</span>
              <span className="cover-year-tag">{data.cover.yearTag}</span>
            </div>
            <h1 className="cover-title">{renderMultiline(data.cover.title)}</h1>
            <div className="cover-emblem">
              <HalftoneIcon type={data.cover.iconType} size={154} />
            </div>
            <div className="cover-footer">
              <span>{data.cover.subtitle}</span>
              <span className="cover-tap-hint">Click to open →</span>
            </div>
          </div>

          <div className="leaf-face leaf-back page-cream" onClick={handlePrev}>
            <div className="page-guilloche" />
            <div className="page-pad bio-page">
              <div className="bio-micro-header">
                <span>PASSPORT • IDENTITY</span>
                <span>{data.cover.yearTag}</span>
              </div>

              <div className="bio-card">
                <div className="bio-avatar-box">
                  <div className="bio-avatar-circle">
                    <span>{data.identity.initials}</span>
                  </div>
                </div>
                <div className="bio-stats-col">
                  <div className="bio-stat-item">
                    <span className="bio-stat-label">{data.identity.stat1Label}</span>
                    <span className="bio-stat-val">{data.identity.stat1Value}</span>
                  </div>
                  <div className="bio-stat-item">
                    <span className="bio-stat-label">{data.identity.stat2Label}</span>
                    <span className="bio-stat-val">{data.identity.stat2Value}</span>
                  </div>
                </div>
              </div>

              <div className="bio-name-block">
                <div className="bio-field-caption">HOLDER / RECIPIENT</div>
                <div className="bio-recipient-name">{data.identity.recipientName}</div>
                <div className="bio-issued-by">ISSUED BY {data.identity.senderName}</div>
              </div>

              <div className="bio-mrz" aria-hidden="true">
                <div>{`P<GREET<<${makeMrzSlug(data.identity.recipientName)}<<<<<<<<`}</div>
                <div>{`FROM<${makeMrzSlug(data.identity.senderName)}<<${data.cover.yearTag.padEnd(4, '<')}<<<<PASS01`}</div>
              </div>
            </div>
          </div>
        </div>

        {/* LEAF 1 */}
        <div
          className={`book-leaf ${1 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 1 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(1)}
        >
          <div className="leaf-face leaf-front page-cream" onClick={handleNext}>
            <div className="page-guilloche" />
            <div className="page-pad stamps-page">
              <h2 className="stamps-title">{data.identity.stampsTitle}</h2>
              <p className="stamps-sub">{data.identity.stampsSubtitle}</p>

              <div className="months-grid">
                {ALL_MONTHS.map((month, idx) => {
                  const active = data.identity.activeMonths.includes(month);
                  return (
                    <button
                      key={month}
                      type="button"
                      className={`month-stamp ${active ? 'is-stamped' : ''}`}
                      style={{ transform: `rotate(${STAMP_ROTATIONS[idx]}deg)` }}
                      onClick={(e) => {
                        if (onToggleMonth) {
                          e.stopPropagation();
                          onToggleMonth(month);
                        }
                      }}
                      title={
                        isEditing ? `Toggle ${month} stamp` : active ? `${month} stamped` : month
                      }
                    >
                      <span className="stamp-ring">{month}</span>
                    </button>
                  );
                })}
              </div>

              <div className="page-turn-cue">Next page →</div>
            </div>
          </div>

          <div className="leaf-face leaf-back page-coral" onClick={handlePrev}>
            <div className="page-pad coral-left-page">
              <div className="coral-top-tag">HIGHLIGHT COUNT</div>
              <div className="coral-hero-wrap">
                <div className="coral-big-num">{data.heroStat.bigNumber}</div>
                <div className="coral-big-label">{data.heroStat.bigLabel}</div>
              </div>
              <div className="coral-foot-note">CHAPTER 01 / MILESTONES</div>
            </div>
          </div>
        </div>

        {/* LEAF 2 */}
        <div
          className={`book-leaf ${2 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 2 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(2)}
        >
          <div className="leaf-face leaf-front page-coral" onClick={handleNext}>
            <div className="boarding-pass-tab" aria-hidden="true">
              <div className="bp-barcode" />
              <span>PASS • {data.cover.yearTag}</span>
            </div>

            <div className="page-pad coral-right-page">
              <div className="breakdown-list">
                {data.heroStat.breakdown.map((item, idx) => (
                  <div key={idx} className="breakdown-row">
                    <span className="breakdown-val">{item.value}</span>
                    <span className="breakdown-lbl">{item.label}</span>
                  </div>
                ))}
              </div>

              <div className="diamond-stamp">
                <span>{renderMultiline(data.heroStat.stampText)}</span>
              </div>
            </div>
          </div>

          <div className="leaf-face leaf-back page-white" onClick={handlePrev}>
            <div className="page-pad marathon-left-page">
              <div className="marathon-top-block">
                <div className="marathon-big">{data.marathon.leftBigNumber}</div>
                <div className="marathon-big-lbl">{data.marathon.leftBigLabel}</div>
              </div>

              <div className="marathon-mid-block">
                <div className="marathon-sub-num">{data.marathon.leftSubNumber}</div>
                <div className="marathon-sub-lbl">{data.marathon.leftSubLabel}</div>
              </div>

              <div className="marathon-quote-pill">
                <span>“{data.marathon.quotePill}”</span>
              </div>
            </div>
          </div>
        </div>

        {/* LEAF 3 */}
        <div
          className={`book-leaf ${3 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 3 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(3)}
        >
          <div className="leaf-face leaf-front page-white" onClick={handleNext}>
            <div className="page-pad marathon-right-page">
              <div className="marathon-pill-badge">
                <Ticket size={13} />
                <span>{data.marathon.badgeLabel}</span>
              </div>

              <div className="marathon-right-stat">
                <div className="marathon-right-num">{data.marathon.rightBigNumber}</div>
                <div className="marathon-right-lbl">{data.marathon.rightBigLabel}</div>
              </div>

              <div className="marathon-mini-card">
                <div className="mini-card-kicker">{data.marathon.rightHighlightTitle}</div>
                <div className="mini-card-value">{data.marathon.rightHighlightValue}</div>
                <svg viewBox="0 0 180 34" className="mini-sparkline" aria-hidden="true">
                  <path
                    d="M 4 28 Q 32 24, 52 16 T 98 18 T 142 8 L 176 5"
                    fill="none"
                    stroke="var(--cover-primary)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx="176" cy="5" r="3.5" fill="var(--cover-primary)" />
                </svg>
              </div>
            </div>
          </div>

          <div className="leaf-face leaf-back page-yellow" onClick={handlePrev}>
            <div className="page-pad yellow-left-page">
              <div className="yellow-frame-box">
                <div className="yellow-hero-num">{data.highlights.leftHeroNumber}</div>
                <p className="yellow-hero-desc">{data.highlights.leftHeroText}</p>
              </div>

              <div className="yellow-secondary-box">
                <div className="yellow-sec-num">{data.highlights.leftSecondaryNumber}</div>
                <p className="yellow-sec-desc">{data.highlights.leftSecondaryText}</p>
              </div>
            </div>
          </div>
        </div>

        {/* LEAF 4 */}
        <div
          className={`book-leaf ${4 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 4 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(4)}
        >
          <div className="leaf-face leaf-front page-white" onClick={handleNext}>
            <div className="page-pad skills-page">
              <h3 className="skills-heading">{data.highlights.rightHeading}</h3>
              <div className="skills-list">
                {data.highlights.skills.map((skill, idx) => (
                  <div key={idx} className="skill-item">
                    <div
                      className="skill-badge-icon"
                      style={{ backgroundColor: SKILL_COLORS[idx % SKILL_COLORS.length] }}
                    >
                      {idx === 0 && <Zap size={14} color="#fff" />}
                      {idx === 1 && <Award size={14} color="#fff" />}
                      {idx === 2 && <Flame size={14} color="#fff" />}
                      {idx === 3 && <Heart size={14} color="#fff" />}
                    </div>
                    <div className="skill-bar-col">
                      <div className="skill-label-row">
                        <span className="skill-name">{skill.name}</span>
                        <span className="skill-pct">{skill.score}%</span>
                      </div>
                      <div className="skill-track">
                        <div
                          className="skill-fill"
                          style={{
                            width: `${skill.score}%`,
                            backgroundColor: SKILL_COLORS[idx % SKILL_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="leaf-face leaf-back page-blue" onClick={handlePrev}>
            <div className="page-pad blue-sunburst-page">
              <div className="blue-heading-wrap">
                <div className="blue-heading">{data.rhythm.leftHeading}</div>
                <div className="blue-highlight-day">{data.rhythm.leftHighlightDay}</div>
              </div>
              <div className="sunburst-center">
                <SunburstChart
                  peakStart={data.rhythm.peakSliceStart}
                  centerLabel={data.rhythm.peakWindow}
                />
              </div>
            </div>
          </div>
        </div>

        {/* LEAF 5 */}
        <div
          className={`book-leaf ${5 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 5 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(5)}
        >
          <div className="leaf-face leaf-front page-white" onClick={handleNext}>
            <div className="postage-stamp-badge" aria-hidden="true">
              <div className="postage-art">
                <div className="postage-sun" />
                <div className="postage-mtn" />
              </div>
              <span>{data.rhythm.stampCaption}</span>
            </div>

            <div className="page-pad streak-page">
              <div className="streak-kicker">{data.rhythm.rightHeading}</div>
              <div className="streak-hero-row">
                <span className="streak-big">{data.rhythm.streakNumber}</span>
                <span className="streak-lbl">{data.rhythm.streakLabel}</span>
              </div>

              <div className="streak-heatmap" aria-hidden="true">
                {Array.from({ length: 36 }).map((_, i) => (
                  <span
                    key={i}
                    className={`heat-dot ${
                      i >= 10 && i <= 23 ? 'is-hot' : i % 3 === 0 ? 'is-warm' : ''
                    }`}
                  />
                ))}
              </div>

              <div className="streak-bars" aria-hidden="true">
                {STREAK_BARS.map((h, i) => (
                  <div key={i} className="streak-bar-col">
                    <div className="streak-bar-fill" style={{ height: `${h}%` }} />
                    <span>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="leaf-face leaf-back page-cream" onClick={handlePrev}>
            <div className="page-pad summary-page">
              <h3 className="summary-heading">{data.finale.summaryHeading}</h3>
              <div className="summary-rows">
                <div className="summary-row">
                  <span className="summary-num">{data.heroStat.bigNumber}</span>
                  <span className="summary-pill pill-coral">{data.heroStat.bigLabel}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-num">{data.highlights.leftHeroNumber}</span>
                  <span className="summary-pill pill-yellow">moments & sparks</span>
                </div>
                <div className="summary-row">
                  <span className="summary-num">{data.marathon.leftBigNumber}</span>
                  <span className="summary-pill pill-blue">{data.marathon.leftBigLabel}</span>
                </div>
              </div>

              <div className="summary-stickers-tray" aria-hidden="true">
                <span className="mini-sticker st-1">
                  <Star size={14} />
                </span>
                <span className="mini-sticker st-2">
                  <Sparkles size={14} />
                </span>
                <span className="mini-sticker st-3">
                  <Heart size={14} />
                </span>
                <span className="mini-sticker st-4">
                  <Award size={14} />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* LEAF 6 */}
        <div
          className={`book-leaf ${6 < spread ? 'is-flipped' : ''} ${
            turningLeaf === 6 ? 'is-turning' : ''
          }`}
          style={getLeafStyle(6)}
        >
          <div className="leaf-face leaf-front page-cream" onClick={handleNext}>
            <div className="page-guilloche" />
            <div className="page-pad finale-page">
              <div className="finale-stamp-headline">
                {renderMultiline(data.finale.rightHeadline)}
              </div>

              <div className="finale-signature-block">
                <span className="sig-label">Signed with love,</span>
                <span className="sig-handwritten">{data.identity.senderName}</span>
              </div>

              <div className="finale-bottom-row">
                <div className="exit-passport-stamp">
                  <span>{data.finale.exitStamp}</span>
                </div>

                <div className="gold-foil-seal">
                  <div className="gold-seal-inner">
                    <span className="gold-seal-text">{data.finale.sealText}</span>
                    <span className="gold-seal-sub">OFFICIAL</span>
                  </div>
                </div>
              </div>

              <div className="page-turn-cue finale-cue">Open final gift →</div>
            </div>
          </div>

          <div className="leaf-face leaf-back cover-face back-cover-face" onClick={handlePrev}>
            <div className="cover-stitch" />
            <div className="cover-spine-crease is-right" />
            <div className="back-cover-emblem">
              <HalftoneIcon
                type={data.cover.iconType}
                size={94}
                color="rgba(255,255,255,0.35)"
                secondaryColor="rgba(255,255,255,0.16)"
              />
            </div>
            <div className="back-cover-footer">
              <span>ISSUED WITH ♥ BY {data.identity.senderName}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
