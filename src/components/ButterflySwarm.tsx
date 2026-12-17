import React from 'react';

export type ButterflyVariant =
  | 'sakura'
  | 'morpho'
  | 'peach'
  | 'mint'
  | 'violet'
  | 'sunburst';

const PAGE_VARIANTS: ButterflyVariant[] = [
  'sakura',
  'morpho',
  'peach',
  'mint',
  'violet',
  'sunburst',
];

const PALETTES: Record<
  ButterflyVariant,
  { upper: string; lower: string; vein: string; spot: string }
> = {
  sakura: {
    upper: '#f472b6',
    lower: '#fbcfe8',
    vein: '#831843',
    spot: '#fff1f2',
  },
  morpho: {
    upper: '#38bdf8',
    lower: '#bae6fd',
    vein: '#0c4a6e',
    spot: '#f0f9ff',
  },
  peach: {
    upper: '#fb923c',
    lower: '#fde68a',
    vein: '#7c2d12',
    spot: '#fffbeb',
  },
  mint: {
    upper: '#34d399',
    lower: '#a7f3d0',
    vein: '#064e3b',
    spot: '#ecfdf5',
  },
  violet: {
    upper: '#a78bfa',
    lower: '#f5d0fe',
    vein: '#4c1d95',
    spot: '#faf5ff',
  },
  sunburst: {
    upper: '#fbbf24',
    lower: '#fda4af',
    vein: '#78350f',
    spot: '#fffbeb',
  },
};

interface ButterflyGraphicProps {
  variant: ButterflyVariant;
  size?: number;
  wingSpeed?: string;
}

export const ButterflyGraphic: React.FC<ButterflyGraphicProps> = ({
  variant,
  size = 28,
  wingSpeed = '0.36s',
}) => {
  const pal = PALETTES[variant];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="butterfly-svg"
      style={{ '--wing-speed': wingSpeed } as React.CSSProperties}
    >
      <g className="wing-left">
        <path
          d="M31 29 C22 12, 6 10, 6 22 C6 30, 18 35, 30 33 Z"
          fill={pal.upper}
          stroke={pal.vein}
          strokeWidth="1"
          opacity="0.94"
        />
        <path
          d="M30 34 C19 35, 11 43, 14 51 C17 57, 27 52, 31 39 Z"
          fill={pal.lower}
          stroke={pal.vein}
          strokeWidth="1"
          opacity="0.92"
        />
        <circle cx="15" cy="21" r="2.6" fill={pal.spot} opacity="0.88" />
        <circle cx="19" cy="45" r="2" fill={pal.spot} opacity="0.82" />
      </g>

      <g className="wing-right">
        <path
          d="M33 29 C42 12, 58 10, 58 22 C58 30, 46 35, 34 33 Z"
          fill={pal.upper}
          stroke={pal.vein}
          strokeWidth="1"
          opacity="0.94"
        />
        <path
          d="M34 34 C45 35, 53 43, 50 51 C47 57, 37 52, 33 39 Z"
          fill={pal.lower}
          stroke={pal.vein}
          strokeWidth="1"
          opacity="0.92"
        />
        <circle cx="49" cy="21" r="2.6" fill={pal.spot} opacity="0.88" />
        <circle cx="45" cy="45" r="2" fill={pal.spot} opacity="0.82" />
      </g>

      <ellipse cx="32" cy="34" rx="2.1" ry="11" fill={pal.vein} />
      <circle cx="32" cy="22" r="2.2" fill={pal.vein} />
      <path
        d="M31 20 Q27 12, 23 11 M33 20 Q37 12, 41 11"
        stroke={pal.vein}
        strokeWidth="1.1"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface RightPageButterflyProps {
  pageIndex: number;
  isActive: boolean;
}

/** Unique butterfly per right page; only mounted when that page is visible so buried pages cost zero GPU. */
export const RightPageButterfly: React.FC<RightPageButterflyProps> = ({
  pageIndex,
  isActive,
}) => {
  if (!isActive) return null;
  const variant = PAGE_VARIANTS[pageIndex % PAGE_VARIANTS.length];
  const patternClass = `right-bf-pattern-${pageIndex % 3}`;

  return (
    <div className="page-butterfly-bounds" aria-hidden="true">
      <div
        key={`active-${pageIndex}`}
        className={`bf-mover page-right-butterfly ${patternClass} is-entering`}
      >
        <div className="bf-sprite bf-right-sprite">
          <ButterflyGraphic variant={variant} size={30} wingSpeed="0.4s" />
        </div>
      </div>
    </div>
  );
};

interface LeftKissingButterfliesProps {
  pageIndex: number;
  isActive: boolean;
}

/** Two romantic butterflies emerging from bottom-left for a ~5s close-up kiss; only mounted on active page. */
export const LeftKissingButterflies: React.FC<LeftKissingButterfliesProps> = ({
  pageIndex,
  isActive,
}) => {
  if (!isActive) return null;
  const partnerA: ButterflyVariant = PAGE_VARIANTS[pageIndex % PAGE_VARIANTS.length];
  const partnerB: ButterflyVariant = PAGE_VARIANTS[(pageIndex + 1) % PAGE_VARIANTS.length];

  return (
    <div className="page-butterfly-bounds" aria-hidden="true">
      <div key={`kiss-active-${pageIndex}`} className="kiss-scene-wrap">
        <div className="bf-mover kiss-butterfly kiss-bf-left">
          <div className="bf-sprite bf-kiss-left-sprite">
            <ButterflyGraphic variant={partnerA} size={27} wingSpeed="0.42s" />
          </div>
        </div>
        <div className="bf-mover kiss-butterfly kiss-bf-right">
          <div className="bf-sprite bf-kiss-right-sprite">
            <ButterflyGraphic variant={partnerB} size={27} wingSpeed="0.42s" />
          </div>
        </div>
        <div className="kiss-hearts-burst">
          <span className="kh kh-1">♥</span>
          <span className="kh kh-2">♥</span>
          <span className="kh kh-3">♥</span>
        </div>
      </div>
    </div>
  );
};
