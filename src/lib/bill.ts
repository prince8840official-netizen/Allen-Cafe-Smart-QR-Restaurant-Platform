import { Order, PaymentRecord } from '../types';
import { formatINR } from './api';

/**
 * Generates and downloads a formatted, printable Allen Cafe bill / receipt HTML file
 * containing the full order breakdown, taxes, payment status, and transaction ref.
 */
export function downloadOrderBill(order: Order, payment?: PaymentRecord | null) {
  const dateStr = new Date(order.createdAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const paidStamp =
    order.paymentStatus === 'paid'
      ? 'PAID'
      : order.paymentStatus === 'cash_pending'
      ? 'CASH ON TABLE (PENDING)'
      : 'UNPAID';
  const stampColor =
    order.paymentStatus === 'paid'
      ? '#166534'
      : order.paymentStatus === 'cash_pending'
      ? '#92400e'
      : '#991b1b';
  const stampBg =
    order.paymentStatus === 'paid'
      ? '#dcfce7'
      : order.paymentStatus === 'cash_pending'
      ? '#fef3c7'
      : '#fee2e2';

  const itemsHtml = order.items
    .map(
      (li) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #ede5d8;">
          <strong>${li.name}</strong>
          ${li.customizations?.length ? `<div style="font-size:11px;color:#6e442d;">${li.customizations.map((c) => c.label).join(' • ')}</div>` : ''}
          ${li.notes ? `<div style="font-size:11px;color:#c86428;font-style:italic;">“${li.notes}”</div>` : ''}
        </td>
        <td style="padding:10px 8px;text-align:center;border-bottom:1px solid #ede5d8;">${li.quantity}</td>
        <td style="padding:10px 0;text-align:right;border-bottom:1px solid #ede5d8;">${formatINR(li.lineTotalInr)}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Allen Cafe Bill — ${order.orderNumber}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #faf6f0; color: #24150e; margin: 0; padding: 24px; }
    .card { max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e8ddd0; border-radius: 20px; padding: 28px; box-shadow: 0 10px 30px rgba(36,21,14,0.08); }
    .brand { text-align: center; border-bottom: 2px dashed #e8ddd0; padding-bottom: 16px; margin-bottom: 16px; }
    .brand h1 { margin: 0; font-size: 26px; letter-spacing: 0.04em; color: #24150e; }
    .brand h1 span { color: #c86428; }
    .tagline { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #6e442d; margin-top: 4px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 12px; margin-bottom: 16px; }
    .meta div { background: #faf6f0; padding: 8px 12px; border-radius: 10px; }
    .meta span { display: block; font-size: 10px; text-transform: uppercase; color: #6e442d; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #6e442d; padding-bottom: 8px; border-bottom: 2px solid #24150e; }
    .totals { margin-top: 16px; font-size: 13px; }
    .totals .row { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals .grand { font-size: 18px; font-weight: 800; border-top: 2px solid #24150e; margin-top: 8px; padding-top: 10px; }
    .stamp { display: inline-block; margin-top: 16px; padding: 6px 14px; border-radius: 999px; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; color: ${stampColor}; background: ${stampBg}; }
    .footer { text-align: center; margin-top: 22px; padding-top: 14px; border-top: 1px dashed #e8ddd0; font-size: 12px; color: #6e442d; }
    .print-btn { display: block; width: 100%; margin-top: 16px; padding: 10px; border: 0; border-radius: 999px; background: #24150e; color: #faf6f0; font-weight: 700; cursor: pointer; }
    @media print { .print-btn { display: none; } body { background: #fff; padding: 0; } .card { box-shadow: none; border: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <h1>ALLEN <span>CAFE</span></h1>
      <div class="tagline">Scan • Order • Play • Enjoy</div>
      <div style="font-size:11px;color:#6e442d;margin-top:6px;">42 Coffee Avenue, Connaught Place, New Delhi</div>
    </div>

    <div class="meta">
      <div><span>Order No.</span><strong>#${order.orderNumber}</strong></div>
      <div><span>Table</span><strong>${order.tableLabel}</strong></div>
      <div><span>Date &amp; Time</span><strong>${dateStr}</strong></div>
      <div><span>Order Status</span><strong style="text-transform:uppercase;">${order.status}</strong></div>
      ${payment?.transactionRef ? `<div style="grid-column:span 2;"><span>Transaction Ref</span><strong>${payment.transactionRef} (${payment.method.toUpperCase()})</strong></div>` : ''}
    </div>

    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    ${order.specialInstructions ? `<div style="margin-top:12px;font-size:12px;color:#c86428;"><strong>Note:</strong> ${order.specialInstructions}</div>` : ''}

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${formatINR(order.subtotalInr)}</span></div>
      <div class="row"><span>GST (${order.taxPercent}%)</span><span>${formatINR(order.taxInr)}</span></div>
      <div class="row grand"><span>Total Payable</span><span>${formatINR(order.totalInr)}</span></div>
    </div>

    <div style="text-align:center;">
      <span class="stamp">${paidStamp}</span>
    </div>

    <div class="footer">
      <strong>Thank You for Dining at Allen Cafe!</strong><br/>
      Keep this bill for your order records.
    </div>

    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Allen-Cafe-Bill-${order.orderNumber}-${order.tableLabel.replace(/\s+/g, '-')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
