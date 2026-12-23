import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BellRing,
  X,
  Droplets,
  UtensilsCrossed,
  Sparkles,
  BookOpen,
  Receipt,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { VerifiedTable } from '../types';
import { apiFetch } from '../lib/api';

const REQUEST_OPTIONS = [
  { id: 'water', label: 'Request Water', icon: Droplets },
  { id: 'plates', label: 'Extra Plates', icon: UtensilsCrossed },
  { id: 'tissue', label: 'Tissue / Napkins', icon: Sparkles },
  { id: 'menu', label: 'Physical Menu', icon: BookOpen },
  { id: 'bill', label: 'Request Bill', icon: Receipt },
  { id: 'assistance', label: 'General Help', icon: HelpCircle },
] as const;

interface CallWaiterModalProps {
  verifiedTable: VerifiedTable | null;
  onOpenTableSelector: () => void;
  forceOpen?: boolean;
  onCloseExternal?: () => void;
}

export const CallWaiterModal: React.FC<CallWaiterModalProps> = ({
  verifiedTable,
  onOpenTableSelector,
  forceOpen,
  onCloseExternal,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = forceOpen || internalOpen;
  const setOpen = (val: boolean) => {
    setInternalOpen(val);
    if (!val && onCloseExternal) onCloseExternal();
  };

  const [sending, setSending] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const sendRequest = async (type: typeof REQUEST_OPTIONS[number]['id']) => {
    if (!verifiedTable) {
      setOpen(false);
      onOpenTableSelector();
      return;
    }
    setSending(type);
    setMessage(null);
    try {
      const resp = await apiFetch('/api/waiter-requests', {
        method: 'POST',
        body: JSON.stringify({
          tableCode: verifiedTable.code,
          sig: verifiedTable.sig,
          requestType: type,
        }),
      });
      setMessage({ type: 'ok', text: resp.message });
    } catch (err: any) {
      setMessage({ type: 'err', text: err.message });
    } finally {
      setSending(null);
    }
  };

  return (
    <>
      {/* Floating Call Waiter Button (bottom-left above mobile nav) */}
      <button
        type="button"
        onClick={() => {
          setMessage(null);
          setOpen(true);
        }}
        className="fixed left-3 sm:left-5 bottom-20 lg:bottom-6 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-espresso-900 hover:bg-caramel-500 text-cream-50 text-xs font-extrabold shadow-xl shadow-espresso-950/30 border border-cream-100/15 transition-all hover:scale-105"
      >
        <BellRing className="w-4 h-4 text-caramel-400 animate-pulse" />
        <span className="hidden sm:inline">NEED HELP? CALL WAITER</span>
        <span className="sm:hidden">Call Waiter</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 bg-espresso-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-cream-50 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-xl text-espresso-900">
                    Need Help? Call Waiter
                  </h3>
                  <p className="text-xs text-espresso-600">
                    {verifiedTable
                      ? `Instant alert sent to staff for ${verifiedTable.label}`
                      : 'Please select your table QR first'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-9 h-9 rounded-full bg-cream-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {message && (
                <div
                  className={`p-3 rounded-2xl text-xs font-semibold flex items-start gap-2 ${
                    message.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-900 border border-amber-200'
                  }`}
                >
                  {message.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{message.text}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {REQUEST_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      disabled={sending !== null}
                      onClick={() => sendRequest(opt.id)}
                      className="p-3.5 rounded-2xl bg-white border border-cream-300 hover:border-caramel-500 hover:bg-caramel-100/40 text-left flex flex-col gap-2 transition-all active:scale-95 disabled:opacity-60"
                    >
                      <div className="w-9 h-9 rounded-xl bg-cream-100 text-caramel-600 flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold text-espresso-900">
                        {sending === opt.id ? 'Sending...' : opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
