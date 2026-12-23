import React from 'react';

interface LogoProps {
  variant?: 'dark' | 'light';
  compact?: boolean;
  className?: string;
}

export const AllenCafeLogo: React.FC<LogoProps> = ({
  variant = 'dark',
  compact = false,
  className = '',
}) => {
  const textColor = variant === 'light' ? 'text-cream-100' : 'text-espresso-900';
  const subColor = variant === 'light' ? 'text-cream-300' : 'text-espresso-600';
  const markBg = variant === 'light' ? '#FAF6F0' : '#24150E';
  const cupStroke = variant === 'light' ? '#24150E' : '#FAF6F0';

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={compact ? 36 : 42}
        height={compact ? 36 : 42}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="Allen Cafe Logo"
      >
        {/* Rounded espresso emblem */}
        <rect x="2" y="2" width="44" height="44" rx="14" fill={markBg} />
        {/* Subtle QR corner brackets */}
        <path
          d="M11 16V12.5C11 11.67 11.67 11 12.5 11H16M32 11H35.5C36.33 11 37 11.67 37 12.5V16M37 32V35.5C37 36.33 36.33 37 35.5 37H32M16 37H12.5C11.67 37 11 36.33 11 35.5V32"
          stroke="#C86428"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Minimalist artisan coffee cup */}
        <path
          d="M17 22H29.5V28.5C29.5 31.54 27.04 34 24 34H22.5C19.46 34 17 31.54 17 28.5V22Z"
          stroke={cupStroke}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M29.5 23.5H31.5C33.16 23.5 34.5 24.84 34.5 26.5C34.5 28.16 33.16 29.5 31.5 29.5H29.5"
          stroke={cupStroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Aromatic steam */}
        <path
          d="M20.5 18.5C20.5 17 21.8 16.5 21.8 15"
          stroke="#DE7F44"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M25.5 18.5C25.5 17 26.8 16.5 26.8 15"
          stroke="#DE7F44"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <div className="leading-none">
        <div className={`font-display font-extrabold tracking-tight ${compact ? 'text-lg' : 'text-xl'} ${textColor}`}>
          ALLEN <span className="text-caramel-500">CAFE</span>
        </div>
        {!compact && (
          <div className={`text-[10px] font-semibold tracking-[0.18em] uppercase mt-0.5 ${subColor}`}>
            Scan • Order • Play • Enjoy
          </div>
        )}
      </div>
    </div>
  );
};
