const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { getPool } = require('../config/db');

async function seed() {
  const db = getPool();
  await db.query(
    "INSERT INTO organizations (id,name,tagline,address,phone,logo_text) VALUES (1,'Natya Billing','Official Payment & Fee Receipt','','','N') ON DUPLICATE KEY UPDATE id=id",
  );
  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(32).toString('hex'),
    10,
  );
  const mobile = process.env.INITIAL_USER_MOBILE || '9000000001';
  const [existing] = await db.query(
    'SELECT id FROM users WHERE organization_id=1 AND mobile=? LIMIT 1',
    [mobile],
  );
  if (!existing.length) {
    await db.query(
      "INSERT INTO users (organization_id,name,mobile,password_hash,role) VALUES (1,'Administrator',?,?,'SUPER_ADMIN')",
      [mobile, passwordHash],
    );
  }
  await db.end();
  console.log(
    'Database initialized. Initial login:',
    process.env.INITIAL_USER_MOBILE || '9000000001',
  );
}
seed().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
