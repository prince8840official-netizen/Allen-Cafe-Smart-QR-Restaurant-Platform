import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ClipboardCheck,
  ChefHat,
  Flame,
  BellRing,
  CheckCircle2,
  Clock,
  CreditCard,
  Banknote,
  Smartphone,
  Building2,
  Users,
  Receipt,
  AlertTriangle,
  Sparkles,
  XCircle,
  Download,
} from 'lucide-react';
import { Order, PaymentRecord, VerifiedTable } from '../types';
import { apiFetch, formatINR, timeAgo, broadcastOrderSync } from '../lib/api';
import { downloadOrderBill } from '../lib/bill';

const STAGES = [
  { key: 'received', label: 'Order Received', icon: ClipboardCheck, desc: 'Sent to Allen Cafe kitchen' },
  { key: 'accepted', label: 'Order Accepted', icon: ChefHat, desc: 'Chef acknowledged your order' },
  { key: 'preparing', label: 'Preparing Food', icon: Flame, desc: 'Freshly cooking right now!' },
  { key: 'ready', label: 'Food Ready', icon: BellRing, desc: 'Plated and ready to serve' },
  { key: 'served', label: 'Served at Table', icon: CheckCircle2, desc: 'Enjoy your delicious meal!' },
];

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI', sub: 'Any UPI App', icon: Smartphone },
  { id: 'gpay', label: 'Google Pay', sub: 'Via Razorpay UPI', icon: Smartphone },
  { id: 'phonepe', label: 'PhonePe', sub: 'Via Razorpay UPI', icon: Smartphone },
  { id: 'card', label: 'Card', sub: 'Credit / Debit', icon: CreditCard },
  { id: 'netbanking', label: 'Net Banking', sub: 'All Indian Banks', icon: Building2 },
  { id: 'cash', label: 'Cash on Table', sub: 'Pay waiter at table / counter', icon: Banknote },
] as const;

interface OrderTrackingDrawerProps {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  payments: PaymentRecord[];
  verifiedTable: VerifiedTable | null;
  backendOffline?: boolean;
  onOrdersUpdated: () => void;
  onOpenTableSelector: () => void;
}

export const OrderTrackingDrawer: React.FC<OrderTrackingDrawerProps> = ({
  open,
  onClose,
  orders,
  payments,
  verifiedTable,
  backendOffline = false,
  onOrdersUpdated,
  onOpenTableSelector,
}) => {
  const [payingOrder, setPayingOrder] = useState<Order | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<typeof PAYMENT_METHODS[number]['id']>('upi');
  const [splitCount, setSplitCount] = useState(1);
  const [payLoading, setPayLoading] = useState(false);
  const [payNotice, setPayNotice] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [showPreviousOrders, setShowPreviousOrders] = useState(false);

  const handlePay = async (order: Order) => {
    if (!verifiedTable) return;
    setPayLoading(true);
    setPayNotice(null);
    try {
      const resp = await apiFetch('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          orderId: order.id,
          tableCode: verifiedTable.code,
          sig: verifiedTable.sig,
          method: selectedMethod,
          splitCount,
        }),
      });

      if (resp.mode === 'cash_pending') {
        setPayNotice({ type: 'info', text: resp.message });
        broadcastOrderSync({
          id: order.id,
          tableId: order.tableId,
          tableLabel: order.tableLabel,
          status: order.status,
          paymentStatus: 'cash_pending',
          updatedAt: new Date().toISOString(),
        });
        onOrdersUpdated();
      } else if (resp.mode === 'razorpay' && resp.razorpayOrderId) {
        // Dynamically open Razorpay Checkout if script loaded / load it
        const loadRazorpay = () =>
          new Promise<boolean>((resolve) => {
            if ((window as any).Razorpay) return resolve(true);
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
          });

        const loaded = await loadRazorpay();
        if (!loaded) {
          setPayNotice({ type: 'error', text: 'Could not load Razorpay Checkout script.' });
          return;
        }
        const rzp = new (window as any).Razorpay({
          key: resp.keyId,
          amount: resp.amountPaise,
          currency: resp.currency,
          name: 'ALLEN CAFE',
          description: `Order ${order.orderNumber} (${verifiedTable.label})`,
          order_id: resp.razorpayOrderId,
          theme: { color: '#24150E' },
          handler: async (result: any) => {
            try {
              const verified = await apiFetch('/api/payments/verify', {
                method: 'POST',
                body: JSON.stringify(result),
              });
              setPayNotice({ type: 'success', text: verified.message });
              setReceiptOrder(verified.order);
              if (verified.order) broadcastOrderSync(verified.order);
              onOrdersUpdated();
            } catch (e: any) {
              setPayNotice({ type: 'error', text: e.message });
            }
          },
        });
        rzp.open();
      }
    } catch (err: any) {
      setPayNotice({ type: 'error', text: err.message });
    } finally {
      setPayLoading(false);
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
            className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-lg bg-cream-50 shadow-2xl flex flex-col"
          >
            <div className="px-5 py-4 bg-white border-b border-cream-200 flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-xl text-espresso-900">Live Order Tracker</h2>
                <p className="text-xs text-espresso-600">
                  {verifiedTable
                    ? `Real-time kitchen updates for ${verifiedTable.label}`
                    : 'Verify your table to track orders & pay bills'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-cream-100 hover:bg-cream-200 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {(() => {
                // Strictly show ONLY orders belonging to the customer's verified table, newest first
                const hideDemo = (() => {
                  try {
                    return localStorage.getItem('allen_cafe_hide_demo') === '1';
                  } catch {
                    return false;
                  }
                })();
                const tableOrders = verifiedTable
                  ? orders
                      .filter(
                        (o) =>
                          (o.tableId === verifiedTable.id || o.tableLabel === verifiedTable.label) &&
                          !(hideDemo && o.id.startsWith('ord_hist_'))
                      )
                      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                  : [];
                const recentOrder = tableOrders[0];
                const previousOrders = tableOrders.slice(1);
                const visibleTableOrders = showPreviousOrders ? tableOrders : recentOrder ? [recentOrder] : [];

                if (!verifiedTable) {
                  return (
                    <div className="text-center py-14 px-6">
                      <QrHint onOpenTableSelector={onOpenTableSelector} />
                    </div>
                  );
                }
                if (backendOffline) {
                  return (
                    <div className="bg-amber-50 border border-amber-300/80 rounded-3xl p-6 text-center space-y-3 mt-4">
                      <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                        <AlertTriangle className="w-6 h-6" />
                      </div>
                      <h3 className="font-display font-bold text-xl text-espresso-900">
                        Live Order Tracking Not Connected
                      </h3>
                      <p className="text-xs text-espresso-700 leading-relaxed">
                        You selected <strong>{verifiedTable.label}</strong>, but this Vercel site is currently running in <strong>static preview mode</strong> without the Node.js + Socket.IO backend (<code className="font-mono">server/index.js</code>).
                      </p>
                      <div className="bg-white/90 border border-amber-200 rounded-2xl p-3.5 text-left text-[11px] text-espresso-800 space-y-1.5">
                        <div className="font-bold text-espresso-900">To activate live orders &amp; tracking:</div>
                        <div>1. Deploy this repo&apos;s <code className="font-mono">server/index.js</code> on Render / Railway (<code className="font-mono">render.yaml</code> included).</div>
                        <div>2. Add <code className="font-mono">VITE_API_URL=https://your-backend-url</code> in Vercel Environment Variables and redeploy.</div>
                      </div>
                      <p className="text-[11px] text-amber-900/80">
                        Until connected, Allen Cafe does not simulate fake orders or pretend they reached the kitchen.
                      </p>
                    </div>
                  );
                }
                if (tableOrders.length === 0) {
                  return (
                    <div className="text-center py-14 px-6">
                      <ChefHat className="w-12 h-12 mx-auto text-espresso-400 mb-3" />
                      <h3 className="font-display font-bold text-xl text-espresso-900">No orders yet</h3>
                      <p className="text-sm text-espresso-600 mt-1">
                        Place your first order from {verifiedTable.label} and watch it come alive right here!
                      </p>
                    </div>
                  );
                }
                return (
                  <>
                    {visibleTableOrders.map((order, orderIdx) => {
                      const stageIdx = STAGES.findIndex((s) => s.key === order.status);
                      const isRejected = order.status === 'rejected';
                      const matchingPay = payments.find((p) => p.orderId === order.id);

                      return (
                        <div
                          key={order.id}
                          className="bg-white rounded-3xl border border-cream-200 shadow-card p-4 sm:p-5 space-y-4"
                        >
                          {orderIdx === 0 && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-forest-100 text-forest-800 text-[10px] font-extrabold uppercase tracking-wider">
                              Current / Most Recent Order
                            </div>
                          )}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-base text-espresso-900">
                              #{order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-cream-200 text-espresso-800">
                              {order.tableLabel}
                            </span>
                          </div>
                          <div className="text-xs text-espresso-500 mt-0.5 flex items-center gap-2">
                            <span>{timeAgo(order.createdAt)}</span>
                            {!isRejected && order.status !== 'served' && (
                              <span className="inline-flex items-center gap-1 text-caramel-600 font-semibold">
                                <Clock className="w-3 h-3" /> ETA ~{order.etaMinutes} min
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                            order.paymentStatus === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : order.paymentStatus === 'cash_pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-caramel-100 text-caramel-600'
                          }`}
                        >
                          {order.paymentStatus === 'paid'
                            ? 'Paid'
                            : order.paymentStatus === 'cash_pending'
                            ? 'Cash Pending'
                            : 'Unpaid'}
                        </span>
                      </div>

                      {/* Animated 5-Stage Progress Tracker */}
                      {isRejected ? (
                        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-2.5 text-sm text-red-700 font-semibold">
                          <XCircle className="w-5 h-5 shrink-0" />
                          <span>This order was rejected by the kitchen. Please ask our staff for help.</span>
                        </div>
                      ) : (
                        <div className="space-y-2.5 bg-cream-50 rounded-2xl p-3.5 border border-cream-200">
                          <div className="text-xs font-bold text-espresso-800 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-caramel-500" />
                            {order.status === 'served'
                              ? 'Served! Enjoy your Allen Cafe experience!'
                              : order.status === 'ready'
                              ? 'Your food is ready and on its way!'
                              : 'Your delicious meal is being prepared!'}
                          </div>
                          <div className="grid grid-cols-5 gap-1 pt-1">
                            {STAGES.map((st, idx) => {
                              const done = idx <= stageIdx;
                              const active = idx === stageIdx;
                              const Icon = st.icon;
                              return (
                                <div key={st.key} className="flex flex-col items-center text-center">
                                  <motion.div
                                    animate={active ? { scale: [1, 1.12, 1] } : {}}
                                    transition={{ repeat: active ? Infinity : 0, duration: 1.8 }}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                                      done
                                        ? 'bg-forest-800 text-cream-50 shadow-sm'
                                        : 'bg-cream-200 text-espresso-400'
                                    }`}
                                  >
                                    <Icon className="w-4 h-4" />
                                  </motion.div>
                                  <span
                                    className={`text-[9px] leading-tight mt-1 font-bold ${
                                      done ? 'text-espresso-900' : 'text-espresso-400'
                                    }`}
                                  >
                                    {st.label.split(' ')[1] || st.label}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Line items */}
                      <div className="space-y-1.5 text-xs border-t border-cream-200 pt-3">
                        {order.items.map((li, i) => (
                          <div key={i} className="flex justify-between text-espresso-700">
                            <span>
                              <strong className="text-espresso-900">{li.quantity}×</strong> {li.name}
                            </span>
                            <span className="font-semibold text-espresso-900">{formatINR(li.lineTotalInr)}</span>
                          </div>
                        ))}
                        <div className="flex justify-between pt-2 border-t border-cream-100 text-sm font-extrabold text-espresso-900">
                          <span>Total (incl. {order.taxPercent}% GST)</span>
                          <span>{formatINR(order.totalInr)}</span>
                        </div>
                      </div>

                      {/* Payment Received Confirmation Banner */}
                      {order.paymentStatus === 'paid' && (
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900 font-bold">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <div>
                            <div className="font-extrabold">Payment Received!</div>
                            <div className="text-[11px] font-medium text-emerald-800">
                              Thank you for dining at Allen Cafe. Your bill is ready to download below.
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Actions: Pay or View Receipt + Download Bill */}
                      <div className="flex flex-wrap gap-2">
                        {order.paymentStatus === 'paid' ? (
                          <button
                            type="button"
                            onClick={() => setReceiptOrder(order)}
                            className="flex-1 py-2.5 px-3 rounded-full bg-forest-100 text-forest-800 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-forest-200/70 transition"
                          >
                            <Receipt className="w-4 h-4" />
                            Receipt {matchingPay ? `(${matchingPay.transactionRef})` : ''}
                          </button>
                        ) : !isRejected ? (
                          <button
                            type="button"
                            onClick={() => {
                              setPayingOrder(payingOrder?.id === order.id ? null : order);
                              setPayNotice(null);
                            }}
                            className="flex-1 py-2.5 px-3 rounded-full bg-espresso-900 hover:bg-caramel-500 text-cream-50 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <CreditCard className="w-4 h-4" />
                            {payingOrder?.id === order.id
                              ? 'Hide Payment'
                              : `Pay Bill • ${formatINR(order.totalInr)}`}
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => downloadOrderBill(order, matchingPay)}
                          className="py-2.5 px-4 rounded-full bg-cream-200 hover:bg-cream-300 text-espresso-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download Bill
                        </button>
                      </div>

                      {/* Payment Panel */}
                      {payingOrder?.id === order.id && order.paymentStatus !== 'paid' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="pt-3 border-t border-cream-200 space-y-3"
                        >
                          {/* Bill Split Calculator */}
                          <div className="flex items-center justify-between bg-cream-100 rounded-2xl px-3.5 py-2.5">
                            <div className="flex items-center gap-2 text-xs font-bold text-espresso-800">
                              <Users className="w-4 h-4 text-caramel-500" />
                              Split Bill Between
                            </div>
                            <div className="flex items-center gap-2">
                              {[1, 2, 3, 4].map((n) => (
                                <button
                                  type="button"
                                  key={n}
                                  onClick={() => setSplitCount(n)}
                                  className={`w-7 h-7 rounded-full text-xs font-bold transition ${
                                    splitCount === n
                                      ? 'bg-espresso-900 text-white'
                                      : 'bg-white text-espresso-700 border border-cream-300'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                          {splitCount > 1 && (
                            <p className="text-xs font-bold text-center text-caramel-600">
                              {formatINR(order.totalInr / splitCount)} per person ({splitCount} ways)
                            </p>
                          )}

                          {/* Payment Method Grid */}
                          <div className="grid grid-cols-2 gap-2">
                            {PAYMENT_METHODS.map((pm) => {
                              const Icon = pm.icon;
                              const active = selectedMethod === pm.id;
                              return (
                                <button
                                  type="button"
                                  key={pm.id}
                                  onClick={() => setSelectedMethod(pm.id)}
                                  className={`p-2.5 rounded-2xl border text-left flex items-center gap-2 transition ${
                                    active
                                      ? 'bg-espresso-900 text-cream-50 border-espresso-900'
                                      : 'bg-white text-espresso-900 border-cream-300 hover:border-caramel-400'
                                  }`}
                                >
                                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-caramel-400' : 'text-espresso-600'}`} />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold leading-tight truncate">{pm.label}</div>
                                    <div className={`text-[10px] truncate ${active ? 'text-cream-300' : 'text-espresso-500'}`}>
                                      {pm.sub}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {payNotice && (
                            <div
                              className={`p-3 rounded-2xl text-xs flex items-start gap-2 ${
                                payNotice.type === 'success'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : payNotice.type === 'info'
                                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                  : 'bg-red-50 text-red-800 border border-red-200'
                              }`}
                            >
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>{payNotice.text}</span>
                            </div>
                          )}

                          <button
                            type="button"
                            disabled={payLoading}
                            onClick={() => handlePay(order)}
                            className="w-full h-11 rounded-full bg-caramel-500 hover:bg-caramel-600 disabled:opacity-60 text-white font-bold text-sm transition"
                          >
                            {payLoading
                              ? 'Processing...'
                              : selectedMethod === 'cash'
                              ? 'Request Cash at Counter'
                              : `Pay ${formatINR(order.totalInr)} via Razorpay`}
                          </button>
                          <p className="text-[10px] text-center text-espresso-500">
                            Cards are never stored by Allen Cafe. Bills only mark Paid after verified server confirmation.
                          </p>
                        </motion.div>
                      )}
                    </div>
                  );
                    })}

                    {previousOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowPreviousOrders((v) => !v)}
                        className="w-full py-2.5 rounded-2xl bg-white border border-cream-300 hover:border-caramel-400 text-xs font-bold text-espresso-700 transition"
                      >
                        {showPreviousOrders
                          ? 'Hide Previous Orders'
                          : `Show Previous Orders (${previousOrders.length})`}
                      </button>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Digital Receipt Modal */}
            {receiptOrder && (
              <div
                onClick={() => setReceiptOrder(null)}
                className="fixed inset-0 z-[60] bg-espresso-950/70 flex items-center justify-center p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4"
                >
                  <div className="text-center">
                    <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <h3 className="font-display font-bold text-xl text-espresso-900">
                      Thank You for Dining at Allen Cafe!
                    </h3>
                    <p className="text-xs text-espresso-500 mt-0.5">
                      Digital Receipt • #{receiptOrder.orderNumber} • {receiptOrder.tableLabel}
                    </p>
                  </div>
                  <div className="border-y border-dashed border-cream-300 py-3 space-y-1.5 text-xs">
                    {receiptOrder.items.map((li, i) => (
                      <div key={i} className="flex justify-between">
                        <span>{li.quantity}× {li.name}</span>
                        <span className="font-semibold">{formatINR(li.lineTotalInr)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between text-espresso-500 pt-1">
                      <span>Subtotal</span>
                      <span>{formatINR(receiptOrder.subtotalInr)}</span>
                    </div>
                    <div className="flex justify-between text-espresso-500">
                      <span>GST ({receiptOrder.taxPercent}%)</span>
                      <span>{formatINR(receiptOrder.taxInr)}</span>
                    </div>
                  </div>
                  <div className="flex justify-between font-extrabold text-base text-espresso-900">
                    <span>Paid Total</span>
                    <span>{formatINR(receiptOrder.totalInr)}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadOrderBill(
                          receiptOrder,
                          payments.find((p) => p.orderId === receiptOrder.id)
                        )
                      }
                      className="flex-1 py-2.5 rounded-full bg-caramel-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="py-2.5 px-4 rounded-full bg-cream-200 text-espresso-900 font-bold text-xs"
                    >
                      Print
                    </button>
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(null)}
                      className="py-2.5 px-4 rounded-full bg-espresso-900 text-white font-bold text-xs"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};

const QrHint: React.FC<{ onOpenTableSelector: () => void }> = ({ onOpenTableSelector }) => (
  <>
    <div className="w-16 h-16 mx-auto rounded-2xl bg-caramel-100 text-caramel-600 flex items-center justify-center mb-3">
      <ClipboardCheck className="w-8 h-8" />
    </div>
    <h3 className="font-display font-bold text-xl text-espresso-900">No Active Table Session</h3>
    <p className="text-sm text-espresso-600 mt-1 mb-5">
      Scan the QR code placed on your restaurant table to track live orders and pay bills.
    </p>
    <button
      type="button"
      onClick={onOpenTableSelector}
      className="px-6 py-2.5 rounded-full bg-espresso-900 text-white font-bold text-sm hover:bg-caramel-500 transition-colors"
    >
      Open Table QR Hub
    </button>
  </>
);
