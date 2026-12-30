import React from 'react';

/** Kreis, der sich füllt. part: Anteil von 0 bis 1 */
export default function Ring({ size, width, part, children, ...more }) {
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  const circle = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: width };
  return (
    <div className="ring" style={{ maxWidth: size }} {...more}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle {...circle} className="track" />
        <circle {...circle} className="fill" strokeLinecap="round" strokeDasharray={round} strokeDashoffset={round * (1 - Math.min(1, Math.max(0, part)))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div>{children}</div>
    </div>
  );
}
