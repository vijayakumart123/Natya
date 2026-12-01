const PDFDocument = require('pdfkit');
const { Buffer } = require('buffer');
const { formatINR } = require('./money');
const colors = require('./colors');

function formatDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    return String(value || '-');
  }
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function generateReceiptPdfBuffer(receipt, organization) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.roundedRect(48, 48, 44, 44, 10).fill(colors.maroon);
    doc
      .fillColor(colors.ivory)
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(organization.logo_text || 'N', 48, 60, {
        width: 44,
        align: 'center',
      });

    doc
      .fillColor(colors.maroon)
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(organization.name, 106, 50);
    // doc
    //   .fillColor(colors.maroon)
    //   .font('Helvetica')
    //   .fontSize(10)
    //   .text(`${organization.address} | ${organization.phone}`, 106, 73);

    doc
      .moveTo(48, 108)
      .lineTo(547, 108)
      .strokeColor(colors.gold)
      .lineWidth(1.5)
      .stroke();

    doc.roundedRect(48, 124, 499, 28, 6).fill(colors.ivory);
    doc
      .fillColor(colors.maroon)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('OFFICIAL PAYMENT RECEIPT', 48, 133, {
        width: 499,
        align: 'center',
      });

    const rows = [
      ['Bill / Receipt Number', receipt.bill_number || receipt.receipt_number],
      ['Customer Name', receipt.customer_name],
      ['Customer Mobile', receipt.customer_mobile],
      ['Fee Structure', receipt.fee_name],
      ['Total Fee', formatINR(receipt.total_fee)],
      ['Amount Paid (This Payment)', formatINR(receipt.amount_paid)],
      ['Total Paid So Far', formatINR(receipt.cumulative_paid)],
      ['Balance Due', formatINR(receipt.balance_due)],
      ['Payment Status', receipt.payment_status],
      ['Payment Date', formatDate(receipt.payment_date)],
      ['Payment Method', receipt.payment_method],
    ];

    let y = 174;
    rows.forEach(([label, val], idx) => {
      if (idx % 2 === 0) {
        doc.rect(48, y - 4, 499, 24).fill(colors.ivory);
      }
      doc
        .fillColor(colors.maroon)
        .font('Helvetica')
        .fontSize(11)
        .text(label, 58, y + 2, { width: 220 });
      doc
        .fillColor(colors.maroon)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(String(val), 280, y + 2, { width: 257, align: 'right' });
      y += 26;
    });

    doc
      .moveTo(48, y + 12)
      .lineTo(547, y + 12)
      .strokeColor(colors.gold)
      .lineWidth(1)
      .stroke();

    doc
      .fillColor(colors.maroon)
      .font('Helvetica')
      .fontSize(10)
      .text('Thank you for your payment.', 48, y + 26, {
        width: 499,
        align: 'center',
      });

    doc.end();
  });
}

function generateBillPdfBuffer(bill, organization) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.roundedRect(48, 48, 44, 44, 10).fill(colors.maroon);
    doc
      .fillColor(colors.ivory)
      .font('Helvetica-Bold')
      .fontSize(20)
      .text(organization.logo_text || 'N', 48, 60, {
        width: 44,
        align: 'center',
      });
    doc
      .fillColor(colors.maroon)
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(organization.name, 106, 50);
    // doc
    //   .fillColor(colors.maroon)
    //   .font('Helvetica')
    //   .fontSize(10)
    //   .text(`${organization.address} | ${organization.phone}`, 106, 73);
    doc
      .moveTo(48, 108)
      .lineTo(547, 108)
      .strokeColor(colors.gold)
      .lineWidth(1.5)
      .stroke();
    doc.roundedRect(48, 124, 499, 28, 6).fill(colors.ivory);
    doc
      .fillColor(colors.maroon)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('OFFICIAL BILL / INVOICE', 48, 133, {
        width: 499,
        align: 'center',
      });

    const rows = [
      ['Bill Number', bill.bill_number],
      ['Bill Date', formatDate(bill.payment_date || bill.created_at)],
      ['Customer Name', bill.customer_name],
      ['Customer Mobile', bill.customer_mobile],
      ['Fee Structure', bill.fee_name || '-'],
      ['Total Amount', formatINR(bill.total_amount)],
      ['Amount Paid', formatINR(bill.paid_amount)],
      ['Balance Due', formatINR(bill.balance)],
      ['Payment Status', bill.status],
    ];
    let y = 174;
    rows.forEach(([label, value], index) => {
      if (index % 2 === 0) doc.rect(48, y - 4, 499, 26).fill(colors.ivory);
      doc
        .fillColor(colors.maroon)
        .font('Helvetica')
        .fontSize(11)
        .text(label, 58, y + 2, { width: 220 });
      doc
        .fillColor(colors.maroon)
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(String(value ?? '-'), 280, y + 2, { width: 257, align: 'right' });
      y += 28;
    });
    doc
      .moveTo(48, y + 12)
      .lineTo(547, y + 12)
      .strokeColor(colors.gold)
      .lineWidth(1)
      .stroke();
    doc
      .fillColor(colors.maroon)
      .font('Helvetica')
      .fontSize(10)
      .text('Thank you for your business.', 48, y + 26, {
        width: 499,
        align: 'center',
      });
    doc.end();
  });
}

module.exports = {
  generateReceiptPdfBuffer,
  generateBillPdfBuffer,
};
