import { formatINR } from './money';
import { COLORS } from '../theme/colors';

export const formatReceiptDate = iso => {
  if (!iso) {
    return '-';
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return String(iso);
  }
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const buildReceiptShareText = (receipt, org) => {
  const lines = [
    `*${org.name}*`,
    'Payment Receipt',
    '------------------------------',
    `Bill / Receipt No: ${receipt.billNumber || receipt.receiptNumber}`,
    `Date: ${formatReceiptDate(receipt.paymentDate)}`,
    '',
    `Customer: ${receipt.customerName}`,
    `Mobile: ${receipt.customerMobile}`,
    `Fee Item: ${receipt.feeName}`,
    '',
    `Total Fee: ${formatINR(receipt.totalFee)}`,
    `Amount Paid: ${formatINR(receipt.amountPaid)}`,
    `Balance Due: ${formatINR(receipt.balanceDue)}`,
    `Status: ${receipt.paymentStatus}`,
    `Method: ${receipt.paymentMethod}`,
    '------------------------------',
    'Thank you for your payment!',
  ];
  return lines.join('\n');
};

const escapeHtml = str =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export const buildReceiptHtml = (receipt, org) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: Arial, sans-serif; color: ${COLORS.maroon}; background: ${
  COLORS.ivory
}; padding: 24px; }
  .header { display: flex; align-items: center; border-bottom: 2px solid ${
    COLORS.gold
  }; padding-bottom: 12px; margin-bottom: 16px; }
  .logo { width: 44px; height: 44px; border-radius: 10px; background: ${
    COLORS.maroon
  }; color: ${
  COLORS.ivory
}; font-weight: bold; font-size: 22px; text-align: center; line-height: 44px; margin-right: 12px; }
  .title { font-size: 20px; font-weight: bold; }
  .sub { font-size: 12px; color: ${COLORS.maroon}; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  td { padding: 8px 4px; border-bottom: 1px solid ${
    COLORS.gold
  }; font-size: 14px; }
  td.label { color: ${COLORS.maroon}; width: 45%; }
  td.val { font-weight: 600; text-align: right; }
</style>
</head>
<body>
  <div class="header">
    <div class="logo">${escapeHtml(org.logoText || 'N')}</div>
    <div>
      <div class="title">${escapeHtml(org.name)}</div>
      <div class="sub">${escapeHtml(org.address)} · ${escapeHtml(
  org.phone,
)}</div>
    </div>
  </div>
  <table>
    <tr><td class="label">Bill / Receipt Number</td><td class="val">${escapeHtml(
      receipt.billNumber || receipt.receiptNumber,
    )}</td></tr>
    <tr><td class="label">Customer Name</td><td class="val">${escapeHtml(
      receipt.customerName,
    )}</td></tr>
    <tr><td class="label">Mobile Number</td><td class="val">${escapeHtml(
      receipt.customerMobile,
    )}</td></tr>
    <tr><td class="label">Fee Structure</td><td class="val">${escapeHtml(
      receipt.feeName,
    )}</td></tr>
    <tr><td class="label">Total Fee</td><td class="val">${escapeHtml(
      formatINR(receipt.totalFee),
    )}</td></tr>
    <tr><td class="label">Amount Paid</td><td class="val">${escapeHtml(
      formatINR(receipt.amountPaid),
    )}</td></tr>
    <tr><td class="label">Balance Due</td><td class="val">${escapeHtml(
      formatINR(receipt.balanceDue),
    )}</td></tr>
    <tr><td class="label">Payment Status</td><td class="val">${escapeHtml(
      receipt.paymentStatus,
    )}</td></tr>
    <tr><td class="label">Payment Date</td><td class="val">${escapeHtml(
      formatReceiptDate(receipt.paymentDate),
    )}</td></tr>
    <tr><td class="label">Payment Method</td><td class="val">${escapeHtml(
      receipt.paymentMethod,
    )}</td></tr>
  </table>
</body>
</html>`;

const escapePdfText = text =>
  String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, 'Rs.');
export const generatePdfDocument = (receipt, org) => {
  const lines = [
    `${org.name} - PAYMENT RECEIPT`,
    `${org.address} | ${org.phone}`,
    '------------------------------------------------------------',
    `Bill / Receipt : ${receipt.billNumber || receipt.receiptNumber}`,
    `Payment Date   : ${formatReceiptDate(receipt.paymentDate)}`,
    `Customer Name  : ${receipt.customerName}`,
    `Customer Mobile: ${receipt.customerMobile}`,
    `Fee Item       : ${receipt.feeName}`,
    '------------------------------------------------------------',
    `Total Fee      : Rs. ${Number(receipt.totalFee).toFixed(2)}`,
    `Amount Paid    : Rs. ${Number(receipt.amountPaid).toFixed(2)}`,
    `Balance Due    : Rs. ${Number(receipt.balanceDue).toFixed(2)}`,
    `Payment Status : ${receipt.paymentStatus}`,
    `Payment Method : ${receipt.paymentMethod}`,
    '------------------------------------------------------------',
    'Thank you for your payment.',
  ];

  const streamLines = ['BT', '/F1 11 Tf', '50 760 Td', '16 TL'];
  lines.forEach((line, idx) => {
    const safe = escapePdfText(line);
    if (idx === 0) {
      streamLines.push(`(${safe}) Tj`);
    } else {
      streamLines.push(`T* (${safe}) Tj`);
    }
  });
  streamLines.push('ET');
  const stream = streamLines.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach(obj => {
    offsets.push(pdf.length);
    pdf += obj;
  });

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${
    objects.length + 1
  } /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return pdf;
};
