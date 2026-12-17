import React from 'react';

interface SunburstChartProps {
  peakStart: number;
  centerLabel: string;
}

export const SunburstChart: React.FC<SunburstChartProps> = ({ peakStart, centerLabel }) => {
  const slices = 24;
  const cx = 105;
  const cy = 105;

  const isPeak = (idx: number) => {
    for (let offset = 0; offset < 6; offset += 1) {
      if ((peakStart + offset) % 24 === idx) return true;
    }
    return false;
  };

  return (
    <svg width="210" height="210" viewBox="0 0 210 210" className="sunburst-svg" aria-hidden="true">
      {Array.from({ length: slices }).map((_, idx) => {
        const angleStart = ((idx * 360) / slices - 90) * (Math.PI / 180);
        const angleEnd = (((idx + 0.78) * 360) / slices - 90) * (Math.PI / 180);
        const peak = isPeak(idx);
        const innerR = 46;
        const outerR = peak ? 94 : 68 + ((idx * 17) % 14);

        const x1 = cx + innerR * Math.cos(angleStart);
        const y1 = cy + innerR * Math.sin(angleStart);
        const x2 = cx + outerR * Math.cos(angleStart);
        const y2 = cy + outerR * Math.sin(angleStart);
        const x3 = cx + outerR * Math.cos(angleEnd);
        const y3 = cy + outerR * Math.sin(angleEnd);
        const x4 = cx + innerR * Math.cos(angleEnd);
        const y4 = cy + innerR * Math.sin(angleEnd);

        const d = `M ${x1} ${y1} L ${x2} ${y2} A ${outerR} ${outerR} 0 0 1 ${x3} ${y3} L ${x4} ${y4} A ${innerR} ${innerR} 0 0 0 ${x1} ${y1} Z`;

        return (
          <path
            key={idx}
            d={d}
            fill={peak ? '#facc15' : 'rgba(255,255,255,0.28)'}
            opacity={peak ? 0.98 : 0.75}
          />
        );
      })}
      <circle cx={cx} cy={cy} r={38} fill="rgba(15, 23, 42, 0.25)" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        fill="rgba(255,255,255,0.75)"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
        letterSpacing="1"
      >
        PEAK WINDOW
      </text>
      <text
        x={cx}
        y={cy + 12}
        textAnchor="middle"
        fill="#ffffff"
        fontSize="12"
        fontWeight="800"
        fontFamily="Space Grotesk, sans-serif"
      >
        {centerLabel}
      </text>
    </svg>
  );
};
