const jwt = require('jsonwebtoken');
const { getPool } = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'natya-billing-dev-secret-2026';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      organizationId: user.organization_id,
    },
    JWT_SECRET,
    { expiresIn: '7d' },
  );
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;
    const token = bearerToken || req.query.token;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT id, organization_id, name, mobile, role, blocked FROM users WHERE id = ? LIMIT 1',
      [decoded.sub],
    );

    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid user session' });
    }
    if (user.blocked) {
      return res.status(403).json({ error: 'Your account is blocked' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied for your role' });
    }
    return next();
  };
}

module.exports = {
  JWT_SECRET,
  signToken,
  authenticate,
  requireRole,
};
