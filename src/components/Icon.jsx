import React from 'react';

const PATHS = {
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', check: 'M5 12.5l4.5 4.500L19 7.500', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  play: 'M8 5l11 7-11 7z', home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  calendar: 'M7 5h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM4 10h16M8 3v4M16 3v4',
  bars: 'M6 20v-6M12 20V5M18 20v-10', today: 'M4 6h2M10 6h10M4 12h2M10 12h10M4 18h2M10 18h10',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-4 3.600-6 7.500-6s6.700 2 7.500 6',
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3',
  food: 'M6 3v7a2.500 2.500 0 0 0 5 0V3M8.500 12.500V21M17 21v-7M17 14c-2 0-3-2-3-5s1.300-6 3-6z',
  heart: 'M12 20S4 15 4 9a4.500 4.500 0 0 1 8-2.700A4.500 4.500 0 0 1 20 9c0 6-8 11-8 11z', moon: 'M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z',
  pen: 'M4 20l1-4L16 5l3 3L8 19z', sport: 'M4 9v6M7 6v12M17 6v12M20 9v6M7 12h10',
};
const FILLED = ['play'];

export default function Icon({ name, size = 22 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} fill={FILLED.includes(name) ? 'currentColor' : 'none'} />
    </svg>
  );
}
