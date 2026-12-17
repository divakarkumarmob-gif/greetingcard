import React from 'react';

const PETALS = [
  { left: '6%', delay: '0s', duration: '11s', size: 14, drift: '32px' },
  { left: '16%', delay: '3.2s', duration: '13s', size: 11, drift: '-26px' },
  { left: '28%', delay: '1.4s', duration: '10.5s', size: 15, drift: '28px' },
  { left: '42%', delay: '5.1s', duration: '12.5s', size: 12, drift: '-34px' },
  { left: '58%', delay: '2.3s', duration: '11.5s', size: 14, drift: '22px' },
  { left: '72%', delay: '4.4s', duration: '13.5s', size: 11, drift: '-28px' },
  { left: '84%', delay: '0.8s', duration: '10.8s', size: 15, drift: '26px' },
  { left: '93%', delay: '6.2s', duration: '12.2s', size: 12, drift: '-22px' },
];

interface SakuraPetalsProps {
  lightweight?: boolean;
}

export const SakuraPetals: React.FC<SakuraPetalsProps> = ({ lightweight = false }) => {
  const list = lightweight ? PETALS.filter((_, i) => i % 2 === 0) : PETALS;
  return (
    <div className="sakura-petals-layer" aria-hidden="true">
      {list.map((p, i) => (
        <span
          key={i}
          className="sakura-petal"
          style={
            {
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size * 0.78}px`,
              animationDelay: p.delay,
              animationDuration: p.duration,
              '--petal-drift': p.drift,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
