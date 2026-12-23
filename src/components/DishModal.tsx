import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Plus, Minus, Star, Clock, Sparkles } from 'lucide-react';
import { MenuItem } from '../types';
import { formatINR } from '../lib/api';
import { VegBadge } from './VegBadge';

interface DishModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAdd: (item: MenuItem, quantity: number, selectedOptions: string[], extraDelta: number, notes: string) => void;
}

export const DishModal: React.FC<DishModalProps> = ({ item, onClose, onAdd }) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!item) return;
    setQuantity(1);
    setNotes('');
    const defaults: Record<string, string> = {};
    item.customizations?.forEach((g) => {
      if (g.options?.[0]) defaults[g.group] = g.options[0].label;
    });
    setSelectedByGroup(defaults);
  }, [item]);

  if (!item) return null;

  const selectedOptions = Object.values(selectedByGroup).filter(Boolean);
  let extraDelta = 0;
  item.customizations?.forEach((g) => {
    const chosen = selectedByGroup[g.group];
    const opt = g.options.find((o) => o.label === chosen);
    if (opt) extraDelta += Number(opt.priceDelta || 0);
  });

  const unitPrice = item.priceInr + extraDelta;
  const total = unitPrice * quantity;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-espresso-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <motion.div
          initial={{ y: 60, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 60, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-lg max-h-[90vh] bg-cream-50 rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
        >
          {/* Image Header */}
          <div className="relative h-56 sm:h-64 shrink-0 bg-cream-200">
            <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-espresso-950/60 via-transparent to-transparent" />
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-espresso-900 flex items-center justify-center shadow-md hover:scale-105 transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <VegBadge isVeg={item.isVeg} size="md" />
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-caramel-500 text-white uppercase tracking-wider">
                      {item.badge}
                    </span>
                  )}
                </div>
                <h3 className="font-display font-bold text-2xl leading-tight">{item.name}</h3>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs opacity-90 flex items-center justify-end gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {item.rating.toFixed(1)}
                </div>
                <div className="text-xs opacity-90 flex items-center justify-end gap-1">
                  <Clock className="w-3 h-3" /> {item.prepMinutes} mins
                </div>
              </div>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <p className="text-sm text-espresso-700 leading-relaxed">{item.description}</p>

            {item.customizations?.map((group) => (
              <div key={group.group} className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-espresso-800">
                  <Sparkles className="w-3.5 h-3.5 text-caramel-500" />
                  {group.group}
                </div>
                <div className="grid gap-2">
                  {group.options.map((opt) => {
                    const active = selectedByGroup[group.group] === opt.label;
                    return (
                      <button
                        type="button"
                        key={opt.label}
                        onClick={() =>
                          setSelectedByGroup((prev) => ({ ...prev, [group.group]: opt.label }))
                        }
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-sm font-medium transition-all ${
                          active
                            ? 'bg-espresso-900 text-cream-50 border-espresso-900 shadow-sm'
                            : 'bg-white text-espresso-800 border-cream-300 hover:border-caramel-400'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className={active ? 'text-caramel-400 font-bold' : 'text-espresso-600'}>
                          {opt.priceDelta > 0 ? `+${formatINR(opt.priceDelta)}` : 'Included'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-espresso-800 mb-2">
                Special Cooking Instructions (Optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={200}
                placeholder="e.g., Less spicy, no onions, extra crispy..."
                className="w-full rounded-2xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm text-espresso-900 placeholder:text-espresso-400 focus:outline-none focus:ring-2 focus:ring-caramel-500/40"
              />
            </div>
          </div>

          {/* Sticky Bottom CTA */}
          <div className="p-4 bg-white border-t border-cream-200 flex items-center gap-3">
            <div className="inline-flex items-center gap-2 bg-cream-100 rounded-full p-1.5 border border-cream-300">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-full bg-white text-espresso-900 flex items-center justify-center shadow-sm hover:bg-cream-200"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-6 text-center font-extrabold text-sm">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                className="w-8 h-8 rounded-full bg-espresso-900 text-white flex items-center justify-center hover:bg-caramel-500 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!item.isAvailable}
              onClick={() => {
                onAdd(item, quantity, selectedOptions, extraDelta, notes);
                onClose();
              }}
              className="flex-1 h-12 rounded-full bg-caramel-500 hover:bg-caramel-600 disabled:bg-cream-300 text-white font-bold text-sm px-5 flex items-center justify-between shadow-lg shadow-caramel-500/25 transition-all"
            >
              <span>{item.isAvailable ? 'Add to Cart' : 'Sold Out'}</span>
              <span>{formatINR(total)}</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
