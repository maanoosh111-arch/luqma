import React from 'react';

export const LuqmaMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 52 52"
    fill="none"
    stroke="currentColor"
    strokeWidth="3.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="25" cy="28.5" r="21" />
    <path
      fill="currentColor"
      stroke="none"
      d="M4 27Q6 7 25 7Q42 7 46 24C41 26 39 17 35 20C32 21 33 25 29 25C25 25 27 18 22 19S20 29 15 29C10 29 13 22 9 23Q6 23 4 27Z"
    />
    <path stroke="#fff0cf" strokeWidth="2.4" d="m15 16 2-1.6m7-.8 2 .6m6.2 1.3 1.4 1.3" />
    <path strokeWidth="4" d="M18 32v1.3M33 29v1.3" />
    <path d="M22.5 37.7Q27.5 41.5 31.3 36" />
    <path
      fill="currentColor"
      stroke="none"
      d="M43 0Q44 7 51 8Q44 9 43 16Q42 9 35 8Q42 7 43 0Z"
    />
  </svg>
);

export const SplashAccent: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 90 68" aria-hidden="true">
    <path
      d="M11 38 2 17Q0 12 5 11Q10 10 12 16L16 38ZM32 37 38 5Q39 0 44 1Q50 2 47 10L37 39ZM52 50 77 28Q82 24 86 29Q89 34 83 37L56 54Z"
      fill="currentColor"
    />
  </svg>
);

export const RotateIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 18C5 19 1 15 1 12s5-6 11-6 11 3 11 6c0 1.5-1 3-3 4M10 14l4 4-4 4" />
    <path d="M12 3v9" strokeDasharray="1 3" />
  </svg>
);
