const test = require('node:test');
const assert = require('node:assert/strict');
const { Buffer } = require('buffer');
const jwt = require('jsonwebtoken');

process.env.DB_HOST = process.env.DB_HOST || 'gateway01.test.tidbcloud.com';
process.env.DB_PORT = process.env.DB_PORT || '4000';
process.env.DB_USER = process.env.DB_USER || 'test.root';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'test-db-password';
process.env.DB_NAME = process.env.DB_NAME || 'natya_billing';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.VERCEL = '1';

const db = require('../src/config/db');
const { JWT_SECRET } = require('../src/middleware/auth');

const TEST_USERS = {
  '9000000001': {
    id: 1,
    organization_id: 1,
    name: 'Administrator',
    mobile: '9000000001',
    password_hash: '$2a$10$secret-hash',
    role: 'SUPER_ADMIN',
    blocked: 0,
  },
  '9000000002': {
    id: 2,
    organization_id: 1,
    name: 'Blocked User',
    mobile: '9000000002',
    password_hash: '$2a$10$secret-hash',
    role: 'USER',
    blocked: 1,
  },
};

db.getPool = () => ({
  async query(sql, params = []) {
    if (sql.includes('FROM users WHERE mobile=?')) {
      const user = TEST_USERS[params[0]];
      return [user ? [user] : []];
    }
    return [[]];
  },
});

const app = require('../src/server');

const ENV_KEYS = [
  'OTP_MODE',
  'OTP_DEV_CODE',
  'ALLOW_STATIC_OTP',
  'VERCEL',
  'VERCEL_ENV',
  'NODE_ENV',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_VERIFY_SERVICE_SID',
];

function snapshotEnv() {
  const saved = {};
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
  }
  return saved;
}

function restoreEnv(saved) {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = saved[key];
    }
  }
}

function setEnv(overrides) {
  for (const key of ENV_KEYS) {
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) {
      process.env[key] = value;
    }
  }
}

async function withServer(fn) {
  const server = await new Promise(resolve => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve, reject) =>
      server.close(err => (err ? reject(err) : resolve())),
    );
  }
}

async function postJson(baseUrl, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

function captureLogs(fn) {
  const logs = [];
  const origInfo = console.info;
  const origWarn = console.warn;
  const origError = console.error;
  const record = level => (...args) => {
    logs.push({ level, args });
  };
  console.info = record('info');
  console.warn = record('warn');
  console.error = record('error');
  return Promise.resolve()
    .then(() => fn(logs))
    .finally(() => {
      console.info = origInfo;
      console.warn = origWarn;
      console.error = origError;
    });
}

test('TiDB Cloud TLS configuration preserves strict certificate verification', () => {
  assert.equal(db.DB_CONFIG.ssl.minVersion, 'TLSv1.2');
  assert.equal(db.DB_CONFIG.ssl.rejectUnauthorized, true);
  assert.ok(Buffer.isBuffer(db.DB_CONFIG.ssl.ca));
  assert.ok(db.DB_CONFIG.ssl.ca.length > 0);
});

test('Preview static OTP request succeeds without calling Twilio and logs safe diagnostics', async () => {
  const saved = snapshotEnv();
  const origFetch = global.fetch;
  let twilioCalled = false;

  try {
    setEnv({
      VERCEL: '1',
      VERCEL_ENV: 'preview',
      NODE_ENV: 'production',
      OTP_MODE: 'static',
      OTP_DEV_CODE: '0000',
    });

    await captureLogs(async logs => {
      await withServer(async baseUrl => {
        global.fetch = async (url, init) => {
          if (String(url).includes('twilio.com')) {
            twilioCalled = true;
            throw new Error('Twilio must not be called in static mode');
          }
          return origFetch(url, init);
        };

        const res = await postJson(baseUrl, '/api/auth/otp/request', {
          mobile: '9000000001',
        });

        assert.equal(res.status, 202);
        assert.match(res.data.message, /configured testing code/i);
        assert.equal(twilioCalled, false);
      });

      const serialized = JSON.stringify(logs);
      assert.ok(
        logs.some(
          l =>
            l.level === 'info' &&
            l.args[0] === '[AUTH] OTP mode:' &&
            l.args[1] === 'static',
        ),
      );
      assert.ok(
        logs.some(
          l =>
            l.level === 'info' &&
            l.args[0] === '[AUTH] OTP environment:' &&
            l.args[1].vercelEnv === 'preview' &&
            l.args[1].nodeEnv === 'production' &&
            l.args[1].hasOtpDevCode === true &&
            l.args[1].staticAuthorized === true,
        ),
      );
      assert.equal(serialized.includes('0000'), false);
      assert.equal(serialized.includes('test-db-password'), false);
    });
  } finally {
    global.fetch = origFetch;
    restoreEnv(saved);
  }
});

test('Production defaults to static OTP 0000 without Twilio credentials', async () => {
  const saved = snapshotEnv();
  const origFetch = global.fetch;
  let twilioCalled = false;

  try {
    for (const envConfig of [
      {
        VERCEL: '1',
        VERCEL_ENV: 'production',
        NODE_ENV: 'production',
      },
      {
        VERCEL: '1',
        VERCEL_ENV: 'production',
        NODE_ENV: 'production',
        OTP_MODE: 'static',
        OTP_DEV_CODE: '0000',
      },
    ]) {
      setEnv(envConfig);
      await withServer(async baseUrl => {
        global.fetch = async (url, init) => {
          if (String(url).includes('twilio.com')) {
            twilioCalled = true;
          }
          return origFetch(url, init);
        };

        const reqRes = await postJson(baseUrl, '/api/auth/otp/request', {
          mobile: '9000000001',
        });
        assert.equal(reqRes.status, 202);

        const verifyRes = await postJson(baseUrl, '/api/auth/otp/verify', {
          mobile: '9000000001',
          code: '0000',
        });
        assert.equal(verifyRes.status, 200);
        assert.ok(verifyRes.data.token);
        const decoded = jwt.verify(verifyRes.data.token, JWT_SECRET);
        assert.equal(decoded.sub, 1);
        assert.equal(decoded.role, 'SUPER_ADMIN');
        assert.equal(verifyRes.data.user.mobile, '9000000001');
        assert.equal(verifyRes.data.user.password_hash, undefined);
      });
    }

    assert.equal(twilioCalled, false);
  } finally {
    global.fetch = origFetch;
    restoreEnv(saved);
  }
});

test('Static OTP verification rejects incorrect OTP', async () => {
  const saved = snapshotEnv();
  try {
    setEnv({
      VERCEL: '1',
      VERCEL_ENV: 'production',
      NODE_ENV: 'production',
      OTP_MODE: 'static',
      OTP_DEV_CODE: '0000',
    });

    await withServer(async baseUrl => {
      const res = await postJson(baseUrl, '/api/auth/otp/verify', {
        mobile: '9000000001',
        code: '9999',
      });

      assert.equal(res.status, 401);
      assert.match(res.data.error, /invalid or expired/i);
    });
  } finally {
    restoreEnv(saved);
  }
});

test('Unknown and blocked mobile numbers retain account-protection behavior', async () => {
  const saved = snapshotEnv();
  try {
    setEnv({
      VERCEL: '1',
      VERCEL_ENV: 'production',
      NODE_ENV: 'production',
      OTP_MODE: 'static',
      OTP_DEV_CODE: '0000',
    });

    await withServer(async baseUrl => {
      const knownReq = await postJson(baseUrl, '/api/auth/otp/request', {
        mobile: '9000000001',
      });
      const unknownReq = await postJson(baseUrl, '/api/auth/otp/request', {
        mobile: '9999999999',
      });
      const blockedReq = await postJson(baseUrl, '/api/auth/otp/request', {
        mobile: '9000000002',
      });

      assert.equal(unknownReq.status, 202);
      assert.equal(blockedReq.status, 202);
      assert.equal(unknownReq.data.message, knownReq.data.message);
      assert.equal(blockedReq.data.message, knownReq.data.message);

      const unknownVerify = await postJson(baseUrl, '/api/auth/otp/verify', {
        mobile: '9999999999',
        code: '0000',
      });
      const blockedVerify = await postJson(baseUrl, '/api/auth/otp/verify', {
        mobile: '9000000002',
        code: '0000',
      });

      assert.equal(unknownVerify.status, 401);
      assert.equal(blockedVerify.status, 401);
      assert.match(unknownVerify.data.error, /unavailable/i);
      assert.match(blockedVerify.data.error, /unavailable/i);
    });
  } finally {
    restoreEnv(saved);
  }
});

test('Explicit OTP_MODE=twilio continues to support Twilio Verify', async () => {
  const saved = snapshotEnv();
  const origFetch = global.fetch;
  const twilioCalls = [];

  try {
    setEnv({
      VERCEL: '1',
      VERCEL_ENV: 'production',
      NODE_ENV: 'production',
      OTP_MODE: 'twilio',
      TWILIO_ACCOUNT_SID: 'ACtest123',
      TWILIO_AUTH_TOKEN: 'twilio-secret-token',
      TWILIO_VERIFY_SERVICE_SID: 'VAtest123',
    });

    await captureLogs(async logs => {
      await withServer(async baseUrl => {
        global.fetch = async (url, init) => {
          const target = String(url);
          if (target.startsWith('https://verify.twilio.com/')) {
            twilioCalls.push({ url: target, body: String(init.body) });
            const approved = target.endsWith('/VerificationCheck');
            return {
              ok: true,
              status: 200,
              async json() {
                return approved ? { status: 'approved' } : { status: 'pending' };
              },
            };
          }
          return origFetch(url, init);
        };

        const reqRes = await postJson(baseUrl, '/api/auth/otp/request', {
          mobile: '9000000001',
        });
        assert.equal(reqRes.status, 202);

        const verifyRes = await postJson(baseUrl, '/api/auth/otp/verify', {
          mobile: '9000000001',
          code: '123456',
        });
        assert.equal(verifyRes.status, 200);
        assert.ok(verifyRes.data.token);
      });

      assert.equal(twilioCalls.length, 2);
      assert.ok(twilioCalls[0].url.endsWith('/Verifications'));
      assert.ok(twilioCalls[1].url.endsWith('/VerificationCheck'));
      const serialized = JSON.stringify(logs);
      assert.equal(serialized.includes('twilio-secret-token'), false);
      assert.equal(serialized.includes('123456'), false);
    });
  } finally {
    global.fetch = origFetch;
    restoreEnv(saved);
  }
});

test('Invalid OTP configuration returns clear 503 error', async () => {
  const saved = snapshotEnv();
  try {
    const cases = [
      {
        name: 'Malformed OTP_DEV_CODE',
        env: {
          VERCEL: '1',
          VERCEL_ENV: 'production',
          NODE_ENV: 'production',
          OTP_MODE: 'static',
          OTP_DEV_CODE: 'abc',
        },
        pattern: /OTP_DEV_CODE/i,
      },
      {
        name: 'Twilio mode missing credentials',
        env: {
          VERCEL: '1',
          VERCEL_ENV: 'production',
          NODE_ENV: 'production',
          OTP_MODE: 'twilio',
        },
        pattern: /Twilio Verify credentials/i,
      },
      {
        name: 'Invalid OTP_MODE value',
        env: {
          VERCEL: '1',
          VERCEL_ENV: 'preview',
          NODE_ENV: 'production',
          OTP_MODE: 'sms-mock',
        },
        pattern: /Invalid OTP_MODE/i,
      },
    ];

    for (const testCase of cases) {
      setEnv(testCase.env);
      await withServer(async baseUrl => {
        const res = await postJson(baseUrl, '/api/auth/otp/request', {
          mobile: '9000000001',
        });
        assert.equal(res.status, 503, testCase.name);
        assert.match(res.data.error, testCase.pattern, testCase.name);
      });
    }
  } finally {
    restoreEnv(saved);
  }
});
