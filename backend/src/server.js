const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../.env');
if (process.env.VERCEL !== '1' && fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath, quiet: true });
}
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { Buffer } = require('buffer');
const { getPool, createRootConnection, DB_CONFIG } = require('./config/db');
const { signToken, authenticate, requireRole } = require('./middleware/auth');
const {
  generateReceiptPdfBuffer,
  generateBillPdfBuffer,
} = require('./utils/pdfGenerator');

const app = express();
app.use(cors());
app.use(express.json());
const asyncRoute = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const graphVersion = process.env.WHATSAPP_API_VERSION || 'v27.0';

function readEnv(name) {
  return String(process.env[name] || '').trim();
}

function logOtpDiagnostics({
  otpMode,
  vercelEnv,
  nodeEnv,
  hasOtpDevCode,
  staticAuthorized,
}) {
  console.info('[AUTH] OTP mode:', otpMode);
  console.info('[AUTH] OTP environment:', {
    otpMode,
    vercelEnv: vercelEnv || 'none',
    nodeEnv: nodeEnv || 'unset',
    hasOtpDevCode,
    staticAuthorized,
  });
}

function getOtpConfig() {
  const rawMode = readEnv('OTP_MODE').toLowerCase();
  const vercelEnv = readEnv('VERCEL_ENV').toLowerCase();
  const nodeEnv = readEnv('NODE_ENV').toLowerCase();
  const configuredCode = readEnv('OTP_DEV_CODE');
  const hasOtpDevCode = Boolean(configuredCode);
  const mode = rawMode || 'static';
  const staticAuthorized = mode === 'static';

  logOtpDiagnostics({
    otpMode: mode,
    vercelEnv,
    nodeEnv,
    hasOtpDevCode,
    staticAuthorized,
  });

  if (!['static', 'twilio'].includes(mode)) {
    const error = new Error('Invalid OTP_MODE configuration.');
    error.status = 503;
    throw error;
  }

  if (mode === 'static') {
    const otpDevCode = configuredCode || '0000';
    if (!/^\d{4,10}$/.test(otpDevCode)) {
      console.error('[AUTH] Static OTP code is invalid.');
      const error = new Error(
        'Static OTP is not configured correctly. Set a 4-10 digit OTP_DEV_CODE.',
      );
      error.status = 503;
      throw error;
    }

    return { mode: 'static', otpDevCode };
  }

  if (
    !readEnv('TWILIO_ACCOUNT_SID') ||
    !readEnv('TWILIO_AUTH_TOKEN') ||
    !readEnv('TWILIO_VERIFY_SERVICE_SID')
  ) {
    const error = new Error(
      'SMS login is not configured. Add Twilio Verify credentials to the environment.',
    );
    error.status = 503;
    throw error;
  }

  return { mode: 'twilio', otpDevCode: '' };
}

function verifyStaticOtp(submittedCode, expectedCode) {
  const submitted = Buffer.from(String(submittedCode || '').trim(), 'utf8');
  const expected = Buffer.from(String(expectedCode || '').trim(), 'utf8');
  if (!expected.length || submitted.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(submitted, expected);
}

function toWhatsAppNumber(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

function toE164India(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  return digits.length === 10 ? `+91${digits}` : `+${digits}`;
}

async function twilioVerify(endpoint, fields) {
  const accountSid = readEnv('TWILIO_ACCOUNT_SID');
  const authToken = readEnv('TWILIO_AUTH_TOKEN');
  const verifyServiceSid = readEnv('TWILIO_VERIFY_SERVICE_SID');
  if (!accountSid || !authToken || !verifyServiceSid) {
    const error = new Error(
      'SMS login is not configured. Add Twilio Verify credentials to the environment.',
    );
    error.status = 503;
    throw error;
  }
  const auth = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
  const body = new URLSearchParams(fields);
  const response = await fetch(
    `https://verify.twilio.com/v2/Services/${verifyServiceSid}/${endpoint}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    },
  );
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error(
      `[AUTH] Twilio Verify ${endpoint} failed: status=${
        response.status
      } code=${result.code || 'unknown'}`,
    );
    const error = new Error(
      'Could not send or verify the login code. Check the SMS provider settings and try again.',
    );
    error.status = response.status === 429 ? 429 : 502;
    throw error;
  }
  return result;
}

function whatsappGraphError(metaError, action) {
  const code = Number(metaError?.code);
  const subcode = metaError?.error_subcode;
  const safeMetaMessage = metaError?.message || 'Unknown Meta API error';
  console.error(
    `[WHATSAPP] ${action} failed: code=${code || 'unknown'} subcode=${
      subcode || 'none'
    } type=${metaError?.type || 'unknown'}`,
  );
  let message = `WhatsApp ${action} failed${
    code ? ` (Meta code ${code}${subcode ? `/${subcode}` : ''})` : ''
  }: ${safeMetaMessage}`;
  if (code === 190 && Number(subcode) === 463) {
    message =
      'WHATSAPP_ACCESS_TOKEN has expired (Meta OAuth error 190/463). Replace it with a current System User access token that has WhatsApp messaging access, then restart the backend.';
  } else if (code === 190) {
    message =
      'Meta rejected WHATSAPP_ACCESS_TOKEN (OAuth error 190). It may be expired or invalid. Generate a current System User access token, put the complete token only in backend/.env (without a "Bearer " prefix), then restart the backend.';
  } else if (code === 10 || code === 200) {
    message = `Meta denied WhatsApp ${action} (permission error ${code}). Check that the token has WhatsApp Business messaging access to this phone number.`;
  } else if (code === 131047) {
    message =
      'WhatsApp customer-service window has expired. Use the approved natya_payment_receipt_pdf document template by setting WHATSAPP_TEMPLATE_NAME and WHATSAPP_TEMPLATE_LANGUAGE in backend/.env.';
  } else if (code === 132001) {
    message =
      'The WhatsApp template is not approved or its name/language does not match. Approve natya_payment_receipt_pdf and set its exact language code in backend/.env.';
  } else if (code === 132000) {
    message =
      'The WhatsApp template body variables do not match. Verify that natya_payment_receipt_pdf has four body variables in the documented order.';
  }
  const error = new Error(message);
  error.status = 502;
  return error;
}

async function sendPdfToWhatsApp({
  mobile,
  filename,
  caption,
  pdf,
  templateBodyParameters = [],
}) {
  const { WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID } = process.env;
  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
    const error = new Error(
      'Configure WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in backend/.env',
    );
    error.status = 503;
    throw error;
  }

  const mediaForm = new FormData();
  mediaForm.append('messaging_product', 'whatsapp');
  mediaForm.append(
    'file',
    new Blob([pdf], { type: 'application/pdf' }),
    filename,
  );
  const baseUrl = `https://graph.facebook.com/${graphVersion}/${WHATSAPP_PHONE_NUMBER_ID}`;
  const uploaded = await fetch(`${baseUrl}/media`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}` },
    body: mediaForm,
  });
  const media = await uploaded.json();
  if (!uploaded.ok) {
    throw whatsappGraphError(media.error, 'PDF upload');
  }

  const to = toWhatsAppNumber(mobile);
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: templateName,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en' },
          components: [
            {
              type: 'header',
              parameters: [
                { type: 'document', document: { id: media.id, filename } },
              ],
            },
            ...(templateBodyParameters.length
              ? [
                  {
                    type: 'body',
                    parameters: templateBodyParameters.map(value => ({
                      type: 'text',
                      text: String(value),
                    })),
                  },
                ]
              : []),
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to,
        type: 'document',
        document: { id: media.id, filename, caption },
      };
  const sent = await fetch(`${baseUrl}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const result = await sent.json();
  if (!sent.ok) {
    throw whatsappGraphError(result.error, 'message send');
  }
  return result.messages?.[0]?.id;
}

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post(
  '/api/auth/otp/request',
  asyncRoute(async (req, res) => {
    const { mode: otpMode } = getOtpConfig();
    const mobile = String(req.body?.mobile || '').trim();
    if (!/^\d{10}$/.test(mobile))
      return res
        .status(400)
        .json({ error: 'Mobile number must contain exactly 10 digits' });
    const requestMessage =
      otpMode === 'static'
        ? 'If this mobile number is registered, enter the configured testing code to continue.'
        : 'If this mobile number is registered, a login code will be sent.';
    const [rows] = await getPool().query(
      'SELECT id, blocked FROM users WHERE mobile=? LIMIT 1',
      [mobile],
    );
    // Use the same response for unknown and blocked accounts to avoid account discovery.
    if (!rows[0] || rows[0].blocked) {
      console.warn(
        `[AUTH] OTP request ignored for unavailable account ending ${mobile.slice(
          -4,
        )}`,
      );
      return res.status(202).json({ message: requestMessage });
    }
    if (otpMode === 'static') {
      console.info(
        `[AUTH] Static testing OTP request accepted for user id=${rows[0].id}`,
      );
      return res.status(202).json({ message: requestMessage });
    }
    await twilioVerify('Verifications', {
      To: toE164India(mobile),
      Channel: 'sms',
    });
    console.info(`[AUTH] Login OTP requested for user id=${rows[0].id}`);
    return res.status(202).json({ message: requestMessage });
  }),
);

app.post(
  '/api/auth/otp/verify',
  asyncRoute(async (req, res) => {
    const { mode: otpMode, otpDevCode } = getOtpConfig();
    const mobile = String(req.body?.mobile || '').trim();
    const code = String(req.body?.code || '').trim();
    if (!/^\d{10}$/.test(mobile))
      return res
        .status(400)
        .json({ error: 'Mobile number must contain exactly 10 digits' });
    if (!/^\d{4,10}$/.test(code))
      return res.status(400).json({ error: 'Enter the valid login code' });
    let verified = false;
    if (otpMode === 'static') {
      verified = verifyStaticOtp(code, otpDevCode);
    } else {
      const verification = await twilioVerify('VerificationCheck', {
        To: toE164India(mobile),
        Code: code,
      });
      verified = verification.status === 'approved';
    }
    if (!verified) {
      console.warn(
        `[AUTH] Invalid/expired OTP for mobile ending ${mobile.slice(-4)}`,
      );
      return res.status(401).json({
        error:
          'The login code is invalid or expired. Request a new code and try again.',
      });
    }
    const [rows] = await getPool().query(
      'SELECT * FROM users WHERE mobile=? LIMIT 1',
      [mobile],
    );
    const user = rows[0];
    if (!user || user.blocked) {
      console.warn(
        `[AUTH] OTP verified but account unavailable for mobile ending ${mobile.slice(
          -4,
        )}`,
      );
      return res.status(401).json({
        error: 'This account is unavailable. Contact your administrator.',
      });
    }
    const { password_hash, ...safeUser } = user;
    console.info(`[AUTH] OTP login successful for user id=${user.id}`);
    return res.json({ token: signToken(user), user: safeUser });
  }),
);

app.get(
  '/api/bootstrap',
  authenticate,
  asyncRoute(async (req, res) => {
    const db = getPool();
    const org = req.user.organization_id;
    const [[organization]] = await db.query(
      'SELECT * FROM organizations WHERE id = ?',
      [org],
    );
    const [fees] = await db.query(
      'SELECT id, organization_id AS organizationId, name, amount, active FROM fee_structures WHERE organization_id = ?',
      [org],
    );
    const [customers] = await db.query(
      'SELECT id, organization_id AS organizationId, name, mobile FROM customers WHERE organization_id = ?',
      [org],
    );
    const [bills] = await db.query(
      `SELECT b.id, b.bill_number AS billNumber, b.organization_id AS organizationId, b.customer_id AS customerId, c.name AS customerName, c.mobile AS customerMobile, (SELECT fee_structure_id FROM bill_items WHERE bill_id=b.id LIMIT 1) AS feeId, (SELECT fee_name FROM bill_items WHERE bill_id=b.id LIMIT 1) AS feeName, b.total_amount AS totalAmount, b.paid_amount AS paidAmount, b.balance, b.status, b.created_by AS createdBy, b.created_at AS createdAt FROM bills b JOIN customers c ON c.id=b.customer_id WHERE b.organization_id=? ORDER BY b.id DESC`,
      [org],
    );
    const [users] = await db.query(
      'SELECT id, organization_id AS organizationId, name, mobile, role, blocked FROM users WHERE organization_id=?',
      [org],
    );
    const [payments] = await db.query(
      'SELECT p.id, p.bill_id AS billId, b.bill_number AS billNumber, p.organization_id AS organizationId, p.amount, p.payment_method AS paymentMethod, p.paid_at AS paidAt, p.recorded_by AS recordedBy FROM payments p JOIN bills b ON b.id=p.bill_id WHERE p.organization_id=? ORDER BY p.id DESC',
      [org],
    );
    const [receipts] = await db.query(
      'SELECT r.id, r.receipt_number AS receiptNumber, r.payment_id AS paymentId, r.bill_id AS billId, r.organization_id AS organizationId, r.customer_name AS customerName, r.customer_mobile AS customerMobile, r.fee_name AS feeName, r.total_fee AS totalFee, r.amount_paid AS amountPaid, r.cumulative_paid AS cumulativePaid, r.balance_due AS balanceDue, r.payment_status AS paymentStatus, r.payment_date AS paymentDate, r.payment_method AS paymentMethod, b.bill_number AS billNumber FROM receipts r JOIN bills b ON b.id=r.bill_id WHERE r.organization_id=? ORDER BY r.id DESC',
      [org],
    );
    return res.json({
      organization,
      fees,
      customers,
      bills,
      users,
      payments,
      receipts,
      billItems: [],
    });
  }),
);

app.post(
  '/api/users',
  authenticate,
  requireRole('SUPER_ADMIN'),
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const mobile = String(req.body?.mobile || '').trim();
    const role = req.body?.role;
    if (!name) return res.status(400).json({ error: 'Enter a user name' });
    if (!/^\d{10}$/.test(mobile))
      return res
        .status(400)
        .json({ error: 'Mobile number must contain exactly 10 digits' });
    if (!['ADMIN', 'USER'].includes(role))
      return res
        .status(400)
        .json({ error: 'Only Admin or User roles can be created' });
    const db = getPool();
    const [duplicate] = await db.query(
      'SELECT id FROM users WHERE organization_id=? AND mobile=? LIMIT 1',
      [req.user.organization_id, mobile],
    );
    if (duplicate.length)
      return res
        .status(409)
        .json({ error: 'A user with this mobile number already exists' });
    const passwordHash = await bcrypt.hash(
      crypto.randomBytes(32).toString('hex'),
      10,
    );
    try {
      const [result] = await db.query(
        'INSERT INTO users (organization_id,name,mobile,password_hash,role) VALUES (?,?,?,?,?)',
        [req.user.organization_id, name, mobile, passwordHash, role],
      );
      return res.status(201).json({
        user: {
          id: result.insertId,
          organizationId: req.user.organization_id,
          name,
          mobile,
          role,
          blocked: false,
        },
      });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY')
        return res
          .status(409)
          .json({ error: 'A user with this mobile number already exists' });
      throw error;
    }
  }),
);

app.patch(
  '/api/users/:id/blocked',
  authenticate,
  requireRole('SUPER_ADMIN', 'ADMIN'),
  asyncRoute(async (req, res) => {
    const targetId = Number(req.params.id);
    const blocked = req.body?.blocked;
    if (
      !Number.isInteger(targetId) ||
      targetId <= 0 ||
      typeof blocked !== 'boolean'
    ) {
      return res.status(400).json({ error: 'Invalid account status update' });
    }
    const [targets] = await getPool().query(
      'SELECT id, role FROM users WHERE id=? AND organization_id=? LIMIT 1',
      [targetId, req.user.organization_id],
    );
    const target = targets[0];
    const allowed =
      target &&
      ((req.user.role === 'SUPER_ADMIN' &&
        ['ADMIN', 'USER'].includes(target.role)) ||
        (req.user.role === 'ADMIN' && target.role === 'USER'));
    if (!allowed)
      return res
        .status(403)
        .json({ error: 'You are not allowed to change this account status' });
    await getPool().query(
      'UPDATE users SET blocked=? WHERE id=? AND organization_id=?',
      [blocked ? 1 : 0, targetId, req.user.organization_id],
    );
    console.info(
      `[USER] Account ${blocked ? 'blocked' : 'unblocked'} by user id=${
        req.user.id
      }; target id=${targetId}`,
    );
    return res.json({ id: targetId, blocked });
  }),
);

app.post(
  '/api/fees',
  authenticate,
  requireRole('SUPER_ADMIN'),
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name || '').trim();
    const amount = Number(req.body?.amount);
    const id = req.body?.id ? Number(req.body.id) : null;
    if (!name) return res.status(400).json({ error: 'Enter a fee name' });
    if (!Number.isFinite(amount) || amount <= 0)
      return res
        .status(400)
        .json({ error: 'Fee amount must be greater than zero' });
    const db = getPool();
    if (id) {
      const [result] = await db.query(
        'UPDATE fee_structures SET name=?, amount=? WHERE id=? AND organization_id=?',
        [name, amount, id, req.user.organization_id],
      );
      if (!result.affectedRows)
        return res.status(404).json({ error: 'Fee structure not found' });
      const [[fee]] = await db.query(
        'SELECT id, organization_id AS organizationId, name, amount, active FROM fee_structures WHERE id=?',
        [id],
      );
      return res.json({ fee });
    }
    const [result] = await db.query(
      'INSERT INTO fee_structures (organization_id,name,amount,active) VALUES (?,?,?,1)',
      [req.user.organization_id, name, amount],
    );
    const [[fee]] = await db.query(
      'SELECT id, organization_id AS organizationId, name, amount, active FROM fee_structures WHERE id=?',
      [result.insertId],
    );
    return res.status(201).json({ fee });
  }),
);

app.patch(
  '/api/fees/:id/active',
  authenticate,
  requireRole('SUPER_ADMIN'),
  asyncRoute(async (req, res) => {
    const active = req.body?.active;
    if (typeof active !== 'boolean')
      return res.status(400).json({ error: 'Active must be true or false' });
    const [result] = await getPool().query(
      'UPDATE fee_structures SET active=? WHERE id=? AND organization_id=?',
      [active ? 1 : 0, req.params.id, req.user.organization_id],
    );
    if (!result.affectedRows)
      return res.status(404).json({ error: 'Fee structure not found' });
    const [[fee]] = await getPool().query(
      'SELECT id, organization_id AS organizationId, name, amount, active FROM fee_structures WHERE id=?',
      [req.params.id],
    );
    return res.json({ fee });
  }),
);

app.post(
  '/api/bills',
  authenticate,
  requireRole('USER'),
  asyncRoute(async (req, res) => {
    const {
      customerName,
      customerMobile,
      feeId,
      initialPaid = 0,
      paymentMethod = 'Cash',
    } = req.body;
    if (!customerName?.trim() || !/^\d{10}$/.test(String(customerMobile || '')))
      return res.status(400).json({
        error: 'Enter customer name and a valid 10-digit mobile number',
      });
    const db = getPool();
    const org = req.user.organization_id;
    const [feeRows] = await db.query(
      'SELECT * FROM fee_structures WHERE id=? AND organization_id=? AND active=1',
      [feeId, org],
    );
    if (!feeRows[0])
      return res.status(400).json({ error: 'Select an active fee structure' });
    const fee = feeRows[0];
    const total = Number(fee.amount);
    const paid = Number(initialPaid);
    if (!Number.isFinite(paid) || paid < 0 || paid > total)
      return res.status(400).json({ error: 'Invalid initial payment amount' });
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        'INSERT INTO customers (organization_id,name,mobile) VALUES (?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name)',
        [org, customerName.trim(), customerMobile],
      );
      const [[customer]] = await conn.query(
        'SELECT * FROM customers WHERE organization_id=? AND mobile=?',
        [org, customerMobile],
      );
      const status = paid === 0 ? 'UNPAID' : paid >= total ? 'PAID' : 'PARTIAL';
      const pendingBillNumber = `PENDING-${Date.now()}-${Math.floor(
        Math.random() * 1000000,
      )}`;
      const [billResult] = await conn.query(
        'INSERT INTO bills (bill_number,organization_id,customer_id,total_amount,paid_amount,balance,status,created_by) VALUES (?,?,?,?,?,?,?,?)',
        [
          pendingBillNumber,
          org,
          customer.id,
          total,
          paid,
          total - paid,
          status,
          req.user.id,
        ],
      );
      const billNumber = `BILL-${String(billResult.insertId).padStart(4, '0')}`;
      await conn.query('UPDATE bills SET bill_number=? WHERE id=?', [
        billNumber,
        billResult.insertId,
      ]);
      const bill = {
        id: billResult.insertId,
        billNumber,
        organizationId: org,
        customerId: customer.id,
        customerName: customer.name,
        customerMobile: customer.mobile,
        feeId: fee.id,
        feeName: fee.name,
        totalAmount: total,
        paidAmount: paid,
        balance: total - paid,
        status,
        createdBy: req.user.id,
        createdAt: new Date().toISOString(),
      };
      await conn.query(
        'INSERT INTO bill_items (bill_id,fee_structure_id,fee_name,amount) VALUES (?,?,?,?)',
        [bill.id, fee.id, fee.name, total],
      );
      let receipt = null;
      let payment = null;
      if (paid > 0) {
        const [p] = await conn.query(
          'INSERT INTO payments (bill_id,organization_id,amount,payment_method,recorded_by) VALUES (?,?,?,?,?)',
          [bill.id, org, paid, paymentMethod, req.user.id],
        );
        payment = {
          id: p.insertId,
          billId: bill.id,
          organizationId: org,
          amount: paid,
          paymentMethod,
          paidAt: new Date().toISOString(),
          recordedBy: req.user.id,
        };
        const receiptNumber = billNumber;
        const [r] = await conn.query(
          'INSERT INTO receipts (receipt_number,payment_id,bill_id,organization_id,customer_name,customer_mobile,fee_name,total_fee,amount_paid,cumulative_paid,balance_due,payment_status,payment_date,payment_method) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,NOW(),?)',
          [
            receiptNumber,
            p.insertId,
            bill.id,
            org,
            customer.name,
            customer.mobile,
            fee.name,
            total,
            paid,
            paid,
            total - paid,
            status,
            paymentMethod,
          ],
        );
        receipt = {
          id: r.insertId,
          receiptNumber,
          paymentId: p.insertId,
          billId: bill.id,
          billNumber,
          organizationId: org,
          customerName: customer.name,
          customerMobile: customer.mobile,
          feeName: fee.name,
          totalFee: total,
          amountPaid: paid,
          cumulativePaid: paid,
          balanceDue: total - paid,
          paymentStatus: status,
          paymentDate: new Date().toISOString(),
          paymentMethod,
        };
      }
      await conn.commit();
      return res.status(201).json({ bill, payment, receipt });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }),
);

app.post(
  '/api/payments',
  authenticate,
  requireRole('USER'),
  asyncRoute(async (req, res) => {
    const billId = Number(req.body?.billId);
    const amount = Number(req.body?.amount);
    const paymentMethod = String(req.body?.paymentMethod || 'Cash');
    if (
      !Number.isInteger(billId) ||
      billId <= 0 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !['Cash', 'UPI', 'Card', 'Bank Transfer'].includes(paymentMethod)
    ) {
      return res
        .status(400)
        .json({ error: 'Enter a valid payment amount and method' });
    }
    const db = getPool();
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query(
        `SELECT b.*, c.name AS customer_name, c.mobile AS customer_mobile,
        (SELECT fee_name FROM bill_items WHERE bill_id=b.id LIMIT 1) AS fee_name
       FROM bills b JOIN customers c ON c.id=b.customer_id
       WHERE b.id=? AND b.organization_id=? FOR UPDATE`,
        [billId, req.user.organization_id],
      );
      const bill = rows[0];
      if (!bill) {
        await conn.rollback();
        return res.status(404).json({ error: 'Bill not found' });
      }
      const balance = Number(bill.balance);
      const total = Number(bill.total_amount);
      const previousPaid = Number(bill.paid_amount);
      if (amount > balance) {
        await conn.rollback();
        return res
          .status(400)
          .json({ error: 'Payment cannot exceed the remaining balance' });
      }
      const cumulativePaid = Number((previousPaid + amount).toFixed(2));
      const balanceDue = Number((total - cumulativePaid).toFixed(2));
      const status =
        balanceDue <= 0 ? 'PAID' : cumulativePaid > 0 ? 'PARTIAL' : 'UNPAID';
      const [paymentResult] = await conn.query(
        'INSERT INTO payments (bill_id,organization_id,amount,payment_method,recorded_by) VALUES (?,?,?,?,?)',
        [bill.id, req.user.organization_id, amount, paymentMethod, req.user.id],
      );
      await conn.query(
        'UPDATE bills SET paid_amount=?, balance=?, status=? WHERE id=?',
        [cumulativePaid, balanceDue, status, bill.id],
      );
      const [receiptResult] = await conn.query(
        'INSERT INTO receipts (receipt_number,payment_id,bill_id,organization_id,customer_name,customer_mobile,fee_name,total_fee,amount_paid,cumulative_paid,balance_due,payment_status,payment_date,payment_method) VALUES (?,?,?,?,?,?,?,?,?,?,?, ?,NOW(),?)',
        [
          bill.bill_number,
          paymentResult.insertId,
          bill.id,
          req.user.organization_id,
          bill.customer_name,
          bill.customer_mobile,
          bill.fee_name || '-',
          total,
          amount,
          cumulativePaid,
          balanceDue,
          status,
          paymentMethod,
        ],
      );
      await conn.commit();
      const now = new Date().toISOString();
      const updatedBill = {
        id: bill.id,
        billNumber: bill.bill_number,
        organizationId: req.user.organization_id,
        customerId: bill.customer_id,
        customerName: bill.customer_name,
        customerMobile: bill.customer_mobile,
        feeName: bill.fee_name,
        totalAmount: total,
        paidAmount: cumulativePaid,
        balance: balanceDue,
        status,
        createdBy: bill.created_by,
        createdAt: bill.created_at,
      };
      const payment = {
        id: paymentResult.insertId,
        billId: bill.id,
        billNumber: bill.bill_number,
        organizationId: req.user.organization_id,
        amount,
        paymentMethod,
        paidAt: now,
        recordedBy: req.user.id,
      };
      const receipt = {
        id: receiptResult.insertId,
        receiptNumber: bill.bill_number,
        paymentId: payment.id,
        billId: bill.id,
        billNumber: bill.bill_number,
        organizationId: req.user.organization_id,
        customerName: bill.customer_name,
        customerMobile: bill.customer_mobile,
        feeName: bill.fee_name || '-',
        totalFee: total,
        amountPaid: amount,
        cumulativePaid,
        balanceDue,
        paymentStatus: status,
        paymentDate: now,
        paymentMethod,
      };
      return res.status(201).json({ bill: updatedBill, payment, receipt });
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }),
);

app.get(
  '/api/receipts/:id/pdf',
  authenticate,
  asyncRoute(async (req, res) => {
    const [[receipt]] = await getPool().query(
      'SELECT r.*, b.bill_number FROM receipts r JOIN bills b ON b.id=r.bill_id WHERE r.id=? AND r.organization_id=?',
      [req.params.id, req.user.organization_id],
    );
    if (!receipt) return res.status(404).json({ error: 'Receipt not found' });
    const [[org]] = await getPool().query(
      'SELECT * FROM organizations WHERE id=?',
      [req.user.organization_id],
    );
    const buffer = await generateReceiptPdfBuffer(receipt, org);
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${receipt.receipt_number}.pdf"`,
      })
      .send(buffer);
  }),
);

app.get(
  '/api/bills/:id/pdf',
  authenticate,
  asyncRoute(async (req, res) => {
    const [[bill]] = await getPool().query(
      `SELECT b.*, c.name AS customer_name, c.mobile AS customer_mobile, bi.fee_name, b.bill_number, b.created_at AS payment_date FROM bills b JOIN customers c ON c.id=b.customer_id LEFT JOIN bill_items bi ON bi.bill_id=b.id WHERE b.id=? AND b.organization_id=?`,
      [req.params.id, req.user.organization_id],
    );
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    const [[org]] = await getPool().query(
      'SELECT * FROM organizations WHERE id=?',
      [req.user.organization_id],
    );
    const pdf = await generateBillPdfBuffer(bill, org);
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${bill.bill_number}.pdf"`,
      })
      .send(pdf);
  }),
);

// WhatsApp Cloud API sends the generated PDF directly to the customer's WhatsApp number.
app.post(
  '/api/receipts/:id/whatsapp',
  authenticate,
  asyncRoute(async (req, res) => {
    const [[receipt]] = await getPool().query(
      'SELECT r.*, b.bill_number FROM receipts r JOIN bills b ON b.id=r.bill_id WHERE r.id=? AND r.organization_id=?',
      [req.params.id, req.user.organization_id],
    );
    if (!receipt) return res.status(404).json({ error: 'Receipt not found' });
    const [[org]] = await getPool().query(
      'SELECT * FROM organizations WHERE id=?',
      [req.user.organization_id],
    );
    const pdf = await generateReceiptPdfBuffer(receipt, org);
    const messageId = await sendPdfToWhatsApp({
      mobile: receipt.customer_mobile,
      filename: `${receipt.receipt_number}.pdf`,
      caption: `Your receipt ${receipt.receipt_number} for bill ${receipt.bill_number} from ${org.name}`,
      pdf,
      templateBodyParameters: [
        receipt.customer_name,
        'payment receipt',
        receipt.bill_number,
        org.name,
      ],
    });
    return res.json({ ok: true, messageId });
  }),
);

app.post(
  '/api/bills/:id/whatsapp',
  authenticate,
  asyncRoute(async (req, res) => {
    const [[bill]] = await getPool().query(
      `SELECT b.*, c.name AS customer_name, c.mobile AS customer_mobile, bi.fee_name, b.bill_number, b.created_at AS payment_date FROM bills b JOIN customers c ON c.id=b.customer_id LEFT JOIN bill_items bi ON bi.bill_id=b.id WHERE b.id=? AND b.organization_id=?`,
      [req.params.id, req.user.organization_id],
    );
    if (!bill) return res.status(404).json({ error: 'Bill not found' });
    const [[org]] = await getPool().query(
      'SELECT * FROM organizations WHERE id=?',
      [req.user.organization_id],
    );
    const pdf = await generateBillPdfBuffer(bill, org);
    const messageId = await sendPdfToWhatsApp({
      mobile: bill.customer_mobile,
      filename: `${bill.bill_number}.pdf`,
      caption: `Your bill ${bill.bill_number} from ${org.name}`,
      pdf,
      templateBodyParameters: [
        bill.customer_name,
        'bill',
        bill.bill_number,
        org.name,
      ],
    });
    return res.json({ ok: true, messageId });
  }),
);

app.use((err, req, res, _next) => {
  console.error(
    `[API] ${req.method} ${req.originalUrl} failed:`,
    err.stack || err.message || err,
  );
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

async function start() {
  try {
    const root = await createRootConnection();
    await root.query(`CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\``);
    await root.end();
    const schema = fs.readFileSync(
      path.join(__dirname, 'db/schema.sql'),
      'utf8',
    );
    for (const statement of schema
      .split(';')
      .map(sql => sql.trim())
      .filter(Boolean))
      await getPool().query(statement);
    // Upgrade existing installations safely: keep one account per organization/mobile.
    await getPool().query(
      `UPDATE bills b JOIN users duplicate_user ON duplicate_user.id=b.created_by JOIN users canonical_user ON canonical_user.organization_id=duplicate_user.organization_id AND canonical_user.mobile=duplicate_user.mobile AND canonical_user.id=(SELECT MIN(id) FROM users WHERE organization_id=duplicate_user.organization_id AND mobile=duplicate_user.mobile) SET b.created_by=canonical_user.id WHERE duplicate_user.id<>canonical_user.id`,
    );
    await getPool().query(
      `UPDATE payments p JOIN users duplicate_user ON duplicate_user.id=p.recorded_by JOIN users canonical_user ON canonical_user.organization_id=duplicate_user.organization_id AND canonical_user.mobile=duplicate_user.mobile AND canonical_user.id=(SELECT MIN(id) FROM users WHERE organization_id=duplicate_user.organization_id AND mobile=duplicate_user.mobile) SET p.recorded_by=canonical_user.id WHERE duplicate_user.id<>canonical_user.id`,
    );
    await getPool().query(
      'DELETE u FROM users u JOIN users older ON older.organization_id=u.organization_id AND older.mobile=u.mobile AND older.id<u.id',
    );
    const [userIndexes] = await getPool().query(
      "SHOW INDEX FROM users WHERE Key_name='uq_users_org_mobile'",
    );
    if (!userIndexes.length)
      await getPool().query(
        'ALTER TABLE users ADD UNIQUE KEY uq_users_org_mobile (organization_id, mobile)',
      );
    const [receiptNumberIndexes] = await getPool().query(
      "SHOW INDEX FROM receipts WHERE Non_unique=0 AND Column_name='receipt_number'",
    );
    for (const index of receiptNumberIndexes) {
      await getPool().query(
        `ALTER TABLE receipts DROP INDEX \`${index.Key_name}\``,
      );
    }
    // Re-number stored documents by their database sequence and use one shared reference.
    await getPool().query(
      "UPDATE bills SET bill_number=CONCAT('TMP-',id,'-',SUBSTRING(REPLACE(UUID(),'-',''),1,12))",
    );
    await getPool().query(
      "UPDATE bills SET bill_number=CONCAT('BILL-',LPAD(id,4,'0'))",
    );
    await getPool().query(
      'UPDATE receipts r JOIN bills b ON b.id=r.bill_id SET r.receipt_number=b.bill_number',
    );
    await getPool().query(
      "INSERT INTO organizations (id,name,tagline,address,phone,logo_text) VALUES (1,'Natya Billing','Official Payment & Fee Receipt','','','N') ON DUPLICATE KEY UPDATE id=id",
    );
    const adminMobile = process.env.INITIAL_USER_MOBILE || '9000000001';
    const [adminRows] = await getPool().query(
      'SELECT id FROM users WHERE organization_id=1 AND mobile=? LIMIT 1',
      [adminMobile],
    );
    if (!adminRows.length) {
      const initialHash = await bcrypt.hash(
        crypto.randomBytes(32).toString('hex'),
        10,
      );
      await getPool().query(
        "INSERT INTO users (organization_id,name,mobile,password_hash,role) VALUES (1,'Administrator',?,?,'SUPER_ADMIN')",
        [adminMobile, initialHash],
      );
    }
    app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () =>
      console.log('Natya API listening on port 3000'),
    );
  } catch (err) {
    console.error('Backend startup failed:', err.message);
    process.exit(1);
  }
}
if (require.main === module) start();
module.exports = app;
