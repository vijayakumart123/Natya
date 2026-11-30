import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AppProvider, useApp } from '../src/context/AppContext';
import { ROLES, organization } from '../src/data/dummy';
import { addMoney, formatINR, subtractMoney } from '../src/utils/money';
import {
  buildReceiptShareText,
  generatePdfDocument,
} from '../src/utils/pdfReceipt';
import { can, canBlockTarget } from '../src/utils/permissions';

describe('Money arithmetic', () => {
  test('handles exact decimal addition and subtraction', () => {
    expect(subtractMoney(1500.55, 1000.3)).toBe(500.25);
    expect(addMoney(0.1, 0.2)).toBe(0.3);
    expect(formatINR(1500)).toBe('₹1,500');
    expect(formatINR(500.5)).toBe('₹500.50');
  });
});

describe('Role permissions', () => {
  test('enforces Super Admin, Admin, and User permissions', () => {
    expect(can(ROLES.SUPER_ADMIN, 'manageFees')).toBe(true);
    expect(can(ROLES.SUPER_ADMIN, 'createUsers')).toBe(true);
    expect(can(ROLES.SUPER_ADMIN, 'createBills')).toBe(false);

    expect(can(ROLES.ADMIN, 'manageFees')).toBe(false);
    expect(can(ROLES.ADMIN, 'createUsers')).toBe(false);
    expect(can(ROLES.ADMIN, 'blockUsers')).toBe(true);
    expect(can(ROLES.ADMIN, 'viewReports')).toBe(true);

    expect(can(ROLES.USER, 'createBills')).toBe(true);
    expect(can(ROLES.USER, 'recordPayments')).toBe(true);
    expect(can(ROLES.USER, 'manageFees')).toBe(false);
    expect(can(ROLES.USER, 'viewUsers')).toBe(false);
  });

  test('restricts who can block whom', () => {
    expect(canBlockTarget(ROLES.SUPER_ADMIN, ROLES.ADMIN)).toBe(true);
    expect(canBlockTarget(ROLES.SUPER_ADMIN, ROLES.USER)).toBe(true);
    expect(canBlockTarget(ROLES.SUPER_ADMIN, ROLES.SUPER_ADMIN)).toBe(false);

    expect(canBlockTarget(ROLES.ADMIN, ROLES.USER)).toBe(true);
    expect(canBlockTarget(ROLES.ADMIN, ROLES.ADMIN)).toBe(false);
    expect(canBlockTarget(ROLES.ADMIN, ROLES.SUPER_ADMIN)).toBe(false);
  });
});

describe('Billing & multiple partial payments flow', () => {
  test('logs in by user ID, blocks blocked user, and creates separate receipts per payment', async () => {
    let ctx: any = null;
    function Harness() {
      ctx = useApp();
      return null;
    }

    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AppProvider>
          <Harness />
        </AppProvider>,
      );
    });

    // Blocked user #5 cannot log in
    let blockedRes: any;
    await ReactTestRenderer.act(async () => {
      blockedRes = ctx.login('5', '1234');
    });
    expect(blockedRes.ok).toBe(false);

    // User #3 logs in
    let loginRes: any;
    await ReactTestRenderer.act(async () => {
      loginRes = ctx.login('3', '1234');
    });
    expect(loginRes.ok).toBe(true);
    expect(ctx.currentUser.role).toBe(ROLES.USER);

    // Create bill for Standard Fee (1500) with initial payment 1000
    let billRes: any;
    await ReactTestRenderer.act(async () => {
      billRes = ctx.createBill({
        customerName: 'Ramesh Verma',
        customerMobile: '9988776655',
        feeId: 1,
        initialPaid: 1000,
        paymentMethod: 'Cash',
      });
    });
    expect(billRes.ok).toBe(true);
    expect(billRes.bill.totalAmount).toBe(1500);
    expect(billRes.bill.paidAmount).toBe(1000);
    expect(billRes.bill.balance).toBe(500);
    expect(billRes.bill.status).toBe('PARTIAL');
    expect(billRes.receipt.amountPaid).toBe(1000);

    const firstReceiptNumber = billRes.receipt.receiptNumber;

    // Pay remaining 500 -> generates a NEW receipt without overwriting the first
    let payRes: any;
    await ReactTestRenderer.act(async () => {
      payRes = ctx.addPayment({
        billId: billRes.bill.id,
        amount: 500,
        paymentMethod: 'UPI',
      });
    });
    expect(payRes.ok).toBe(true);
    expect(payRes.bill.paidAmount).toBe(1500);
    expect(payRes.bill.balance).toBe(0);
    expect(payRes.bill.status).toBe('PAID');
    expect(payRes.receipt.receiptNumber).not.toBe(firstReceiptNumber);

    const billReceipts = ctx.receipts.filter(
      (r: any) => r.billId === billRes.bill.id,
    );
    expect(billReceipts).toHaveLength(2);

    // Verify PDF & share output
    const pdf = generatePdfDocument(payRes.receipt, organization);
    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf.includes(payRes.receipt.receiptNumber)).toBe(true);
    expect(pdf.trim().endsWith('%%EOF')).toBe(true);

    const shareText = buildReceiptShareText(payRes.receipt, organization);
    expect(shareText).toContain('Ramesh Verma');
    expect(shareText).toContain(payRes.receipt.receiptNumber);
  });
});
