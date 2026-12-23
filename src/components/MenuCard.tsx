import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Plus, Minus, Star, Clock } from 'lucide-react';
import { MenuItem } from '../types';
import { formatINR } from '../lib/api';
import { VegBadge } from './VegBadge';

interface MenuCardProps {
  item: MenuItem;
  cartQty: number;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onQuickAdd: (item: MenuItem) => void;
  onDecrement: (item: MenuItem) => void;
  onOpenCustomize: (item: MenuItem) => void;
}

const BADGE_STYLE: Record<string, string> = {
  BESTSELLER: 'bg-caramel-500 text-white',
  POPULAR: 'bg-forest-800 text-white',
  NEW: 'bg-espresso-900 text-cream-100',
  "CHEF'S PICK": 'bg-amber-700 text-white',
};

export const MenuCard: React.FC<MenuCardProps> = ({
  item,
  cartQty,
  isFavorite,
  onToggleFavorite,
  onQuickAdd,
  onDecrement,
  onOpenCustomize,
}) => {
  const badgeClass =
    (item.badge && BADGE_STYLE[item.badge]) ||
    'bg-forest-700 text-white';

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25 }}
      className="group relative flex flex-col bg-white rounded-[22px] border border-cream-300/80 shadow-card hover:shadow-cardHover transition-shadow overflow-hidden"
    >
      {/* Top Image Area — crisp clean surface inspired by reference */}
      <div
        onClick={() => onOpenCustomize(item)}
        className="relative aspect-[4/3] bg-cream-100 overflow-hidden cursor-pointer"
      >
        <img
          src={item.imageUrl}
          alt={item.name}
          loading="lazy"
          className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
            !item.isAvailable ? 'grayscale opacity-60' : ''
          }`}
        />

        {/* Top-left Pill Badge */}
        {item.badge && item.isAvailable && (
          <span
            className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase shadow-sm ${badgeClass}`}
          >
            {item.badge}
          </span>
        )}
        {!item.isAvailable && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wider uppercase bg-espresso-900/90 text-cream-100">
            SOLD OUT
          </span>
        )}

        {/* Top-right Heart Favorite */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item.id);
          }}
          aria-label="Toggle favorite"
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-sm hover:scale-110 transition-transform"
        >
          <Heart
            className={`w-4 h-4 ${
              isFavorite ? 'fill-caramel-500 text-caramel-500' : 'text-espresso-700'
            }`}
          />
        </button>

        {/* Bottom-right subtle prep time chip */}
        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-espresso-900/75 backdrop-blur-sm text-cream-50 text-[10px] font-semibold inline-flex items-center gap-1">
          <Clock className="w-2.5 h-2.5" />
          {item.prepMinutes}m
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-col flex-1 p-3.5 sm:p-4">
        <div className="flex items-start justify-between gap-2">
          <h3
            onClick={() => onOpenCustomize(item)}
            className="font-bold text-espresso-900 text-[15px] leading-snug line-clamp-1 cursor-pointer hover:text-caramel-600 transition-colors"
          >
            {item.name}
          </h3>
          <VegBadge isVeg={item.isVeg} />
        </div>

        <p className="text-xs text-espresso-600/85 mt-1 line-clamp-2 leading-relaxed flex-1">
          {item.description}
        </p>

        {/* Rating row */}
        <div className="flex items-center gap-1.5 mt-2.5 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-espresso-900">
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            {item.rating.toFixed(1)}
          </span>
          <span className="text-espresso-600/70">({item.ratingCount}+)</span>
          {item.customizations?.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenCustomize(item)}
              className="ml-auto text-[11px] font-semibold text-caramel-600 hover:underline"
            >
              Customise
            </button>
          )}
        </div>

        {/* Price + Circular + Add Button (matching uploaded reference!) */}
        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-cream-200/80">
          <span className="text-lg font-extrabold text-espresso-900 tracking-tight">
            {formatINR(item.priceInr)}
          </span>

          {!item.isAvailable ? (
            <span className="text-xs font-semibold text-espresso-600/70">Unavailable</span>
          ) : cartQty > 0 ? (
            <div className="inline-flex items-center gap-1.5 bg-espresso-900 text-cream-50 rounded-full p-1 shadow-sm">
              <button
                type="button"
                onClick={() => onDecrement(item)}
                aria-label="Decrease quantity"
                className="w-7 h-7 rounded-full bg-espresso-800 hover:bg-caramel-500 flex items-center justify-center transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-5 text-center text-xs font-bold">{cartQty}</span>
              <button
                type="button"
                onClick={() => onQuickAdd(item)}
                aria-label="Increase quantity"
                className="w-7 h-7 rounded-full bg-caramel-500 hover:bg-caramel-400 flex items-center justify-center transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={() =>
                item.customizations?.length > 0 ? onOpenCustomize(item) : onQuickAdd(item)
              }
              aria-label={`Add ${item.name} to cart`}
              className="w-9 h-9 rounded-full bg-caramel-500 hover:bg-caramel-600 text-white flex items-center justify-center shadow-md shadow-caramel-500/25 transition-colors"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </motion.button>
          )}
        </div>
      </div>
    </motion.article>
  );
};
