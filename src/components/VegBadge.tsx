import React from 'react';

export const VegBadge: React.FC<{ isVeg: boolean; size?: 'sm' | 'md' }> = ({
  isVeg,
  size = 'sm',
}) => {
  const outer = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const dot = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';
  const border = isVeg ? 'border-emerald-700' : 'border-red-700';
  const fill = isVeg ? 'bg-emerald-700' : 'bg-red-700';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-[3px] border-[1.5px] ${outer} ${border} bg-white shrink-0`}
      title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
    >
      <span className={`rounded-full ${dot} ${fill}`} />
    </span>
  );
};
