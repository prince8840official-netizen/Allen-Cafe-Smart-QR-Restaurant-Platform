import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShoppingBag, Plus, Minus, Trash2, QrCode, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { CartItem, VerifiedTable } from '../types';
import { formatINR } from '../lib/api';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  gstPercent: number;
  verifiedTable: VerifiedTable | null;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onPlaceOrder: (specialInstructions: string) => Promise<void>;
  onOpenTableSelector: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  gstPercent,
  verifiedTable,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onOpenTableSelector,
}) => {
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const subtotal = items.reduce(
    (sum, ci) => sum + (ci.menuItem.priceInr + ci.extraDelta) * ci.quantity,
    0
  );
  const tax = (subtotal * gstPercent) / 100;
  const total = subtotal + tax;

  const handleConfirm = async () => {
    if (!verifiedTable) {
      onOpenTableSelector();
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onPlaceOrder(instructions);
      setInstructions('');
    } catch (err: any) {
      setError(err.message || 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-espresso-950/55 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md bg-cream-50 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-white border-b border-cream-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-espresso-900 text-cream-50 flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg text-espresso-900 leading-tight">
                    Your Order Cart
                  </h2>
                  <p className="text-xs text-espresso-600">
                    {verifiedTable
                      ? `Verified • ${verifiedTable.label} (${verifiedTable.zone})`
                      : 'Select your table QR to place order'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-cream-100 hover:bg-cream-200 flex items-center justify-center text-espresso-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Table Warning if not verified */}
            {!verifiedTable && items.length > 0 && (
              <div className="mx-4 mt-4 p-3.5 rounded-2xl bg-caramel-100 border border-caramel-400/40 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-espresso-900 font-medium">
                  <QrCode className="w-5 h-5 text-caramel-600 shrink-0" />
                  <span>Scan your table QR code before confirming so your food arrives at the right seat!</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenTableSelector}
                  className="px-3 py-1.5 rounded-full bg-espresso-900 text-white text-xs font-bold whitespace-nowrap"
                >
                  Pick Table
                </button>
              </div>
            )}

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
                  <div className="w-20 h-20 rounded-full bg-cream-200 flex items-center justify-center mb-4">
                    <ShoppingBag className="w-9 h-9 text-espresso-600/60" />
                  </div>
                  <h3 className="font-display font-bold text-xl text-espresso-900">Your cart is hungry!</h3>
                  <p className="text-sm text-espresso-600 mt-1.5 max-w-xs">
                    Browse our wood-fired pizzas, artisan coffees, and gourmet combos to start your order.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-5 px-6 py-2.5 rounded-full bg-espresso-900 text-cream-50 text-sm font-bold hover:bg-caramel-500 transition-colors"
                  >
                    Explore Menu
                  </button>
                </div>
              ) : (
                <>
                  {items.map((ci) => {
                    const unit = ci.menuItem.priceInr + ci.extraDelta;
                    return (
                      <motion.div
                        layout
                        key={ci.cartKey}
                        className="p-3 bg-white rounded-2xl border border-cream-200 shadow-sm flex gap-3"
                      >
                        <img
                          src={ci.menuItem.imageUrl}
                          alt={ci.menuItem.name}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-cream-100"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-bold text-sm text-espresso-900 leading-tight truncate">
                              {ci.menuItem.name}
                            </h4>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(ci.cartKey)}
                              aria-label="Remove item"
                              className="text-espresso-400 hover:text-red-600 p-0.5"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          {ci.selectedOptions.length > 0 && (
                            <p className="text-[11px] text-espresso-600 mt-0.5 line-clamp-1">
                              {ci.selectedOptions.join(' • ')}
                            </p>
                          )}
                          {ci.notes && (
                            <p className="text-[11px] text-caramel-600 italic mt-0.5 line-clamp-1">
                              “{ci.notes}”
                            </p>
                          )}
                          <div className="flex items-center justify-between mt-2">
                            <span className="font-extrabold text-sm text-espresso-900">
                              {formatINR(unit * ci.quantity)}
                            </span>
                            <div className="inline-flex items-center gap-1.5 bg-cream-100 rounded-full p-0.5 border border-cream-300">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(ci.cartKey, -1)}
                                className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-espresso-900 hover:bg-cream-200"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold">{ci.quantity}</span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(ci.cartKey, 1)}
                                className="w-6 h-6 rounded-full bg-espresso-900 text-white flex items-center justify-center hover:bg-caramel-500"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  <div className="pt-2">
                    <label className="block text-xs font-bold text-espresso-700 mb-1.5">
                      Kitchen Note for Entire Order
                    </label>
                    <input
                      type="text"
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      maxLength={300}
                      placeholder="e.g., Serve drinks first, extra napkins..."
                      className="w-full rounded-xl border border-cream-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-caramel-500/40"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Footer Totals & Submit */}
            {items.length > 0 && (
              <div className="p-5 bg-white border-t border-cream-200 space-y-3">
                {error && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-espresso-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-espresso-900">{formatINR(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-espresso-600">
                    <span>GST ({gstPercent}%)</span>
                    <span className="font-semibold text-espresso-900">{formatINR(tax)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-cream-200 text-base font-extrabold text-espresso-900">
                    <span>Total Payable</span>
                    <span>{formatINR(total)}</span>
                  </div>
                </div>

                {verifiedTable && (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-forest-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Signed QR verified for {verifiedTable.label}. Prices validated on server.
                  </div>
                )}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirm}
                  className="w-full h-12 rounded-full bg-caramel-500 hover:bg-caramel-600 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-caramel-500/25 transition-all"
                >
                  {submitting ? (
                    <span>Sending to Kitchen...</span>
                  ) : verifiedTable ? (
                    <>
                      <span>Confirm Order • {formatINR(total)}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <QrCode className="w-4 h-4" />
                      <span>Verify Table & Confirm</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
