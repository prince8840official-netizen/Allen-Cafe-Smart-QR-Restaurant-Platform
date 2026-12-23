import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, QrCode, Users, ShieldCheck, ExternalLink, Download, MapPin } from 'lucide-react';
import QRCode from 'qrcode';
import { PublicTableItem, VerifiedTable } from '../types';
import { apiFetch } from '../lib/api';
import { getFallbackTables } from '../lib/fallbackData';

interface TableQrModalProps {
  open: boolean;
  onClose: () => void;
  verifiedTable: VerifiedTable | null;
  onSelectTable: (table: PublicTableItem) => void;
}

export const TableQrModal: React.FC<TableQrModalProps> = ({
  open,
  onClose,
  verifiedTable,
  onSelectTable,
}) => {
  const [tables, setTables] = useState<PublicTableItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewQr, setPreviewQr] = useState<{ label: string; code: string; url: string; dataUrl: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    apiFetch<{ tables: PublicTableItem[] }>('/api/tables/public')
      .then((d) => {
        if (d.tables?.length) setTables(d.tables);
        else setTables(getFallbackTables());
      })
      .catch(() => {
        setTables(getFallbackTables());
      })
      .finally(() => setLoading(false));
  }, [open]);

  const showQr = async (t: PublicTableItem) => {
    try {
      const res = await apiFetch(`/api/qr/${t.code}`);
      setPreviewQr({ label: t.label, code: t.code, url: res.url, dataUrl: res.dataUrl });
    } catch {
      const url = t.qrUrl || `${window.location.origin}/t/${t.code}?sig=${encodeURIComponent(t.sig)}`;
      const dataUrl = await QRCode.toDataURL(url, {
        errorCorrectionLevel: 'H',
        margin: 2,
        width: 420,
        color: { dark: '#24150E', light: '#FAF6F0' },
      });
      setPreviewQr({ label: t.label, code: t.code, url, dataUrl });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-espresso-950/65 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[88vh] bg-cream-50 rounded-3xl shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 bg-white border-b border-cream-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-espresso-900 text-caramel-400 flex items-center justify-center">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-xl text-espresso-900 leading-tight">
                    Smart Table QR Hub
                  </h2>
                  <p className="text-xs text-espresso-600">
                    Scan any table QR on your phone or click below to launch a verified table session
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-cream-100 hover:bg-cream-200 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="p-3.5 rounded-2xl bg-forest-100 border border-forest-500/20 flex items-start gap-2.5 text-xs text-forest-900">
                <ShieldCheck className="w-5 h-5 text-forest-700 shrink-0 mt-0.5" />
                <div>
                  <strong>HMAC-Signed QR Protection:</strong> Every table URL contains a cryptographic signature (`?sig=...`). Manually changing `table-05` to `table-08` in the browser address bar is automatically blocked by the server.
                </div>
              </div>

              {previewQr && (
                <div className="bg-white rounded-3xl border border-cream-300 p-5 flex flex-col sm:flex-row items-center gap-5 shadow-card">
                  <img
                    src={previewQr.dataUrl}
                    alt={`QR for ${previewQr.label}`}
                    className="w-44 h-44 rounded-2xl border border-cream-200 p-2 bg-cream-50"
                  />
                  <div className="flex-1 text-center sm:text-left space-y-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-caramel-600">
                      Allen Cafe • Scan to Order
                    </div>
                    <h3 className="font-display font-bold text-2xl text-espresso-900">{previewQr.label}</h3>
                    <p className="text-[11px] text-espresso-500 break-all bg-cream-100 px-3 py-1.5 rounded-xl font-mono">
                      {previewQr.url}
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center sm:justify-start pt-1">
                      <a
                        href={previewQr.dataUrl}
                        download={`allen-cafe-${previewQr.code}.png`}
                        className="px-4 py-2 rounded-full bg-espresso-900 text-cream-50 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-caramel-500 transition"
                      >
                        <Download className="w-3.5 h-3.5" /> Download QR PNG
                      </a>
                      <button
                        type="button"
                        onClick={() => setPreviewQr(null)}
                        className="px-4 py-2 rounded-full bg-cream-200 text-espresso-900 text-xs font-bold"
                      >
                        Hide QR
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {loading ? (
                <div className="text-center py-10 text-sm text-espresso-600">Loading restaurant tables...</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {tables.map((t) => {
                    const isCurrent = verifiedTable?.code === t.code;
                    return (
                      <div
                        key={t.id}
                        className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-espresso-900 text-cream-50 border-espresso-900 shadow-lg'
                            : 'bg-white text-espresso-900 border-cream-300 hover:border-caramel-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-base">{t.label}</span>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-caramel-500 text-white uppercase">
                                Active
                              </span>
                            )}
                          </div>
                          <div className={`text-xs flex items-center gap-2 mt-0.5 ${isCurrent ? 'text-cream-300' : 'text-espresso-500'}`}>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {t.zone}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3 h-3" /> {t.capacity} seats
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => showQr(t)}
                            title="View QR Code"
                            className={`p-2 rounded-xl border transition ${
                              isCurrent
                                ? 'border-cream-100/20 hover:bg-espresso-800 text-cream-100'
                                : 'border-cream-300 hover:bg-cream-100 text-espresso-700'
                            }`}
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectTable(t);
                              onClose();
                            }}
                            className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition ${
                              isCurrent
                                ? 'bg-caramel-500 text-white'
                                : 'bg-espresso-900 text-cream-50 hover:bg-caramel-500'
                            }`}
                          >
                            {isCurrent ? 'Selected' : 'Sit Here'}
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
