const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

const caPath = process.env.DB_SSL_CA_PATH
  ? path.resolve(process.env.DB_SSL_CA_PATH)
  : path.join(__dirname, '../certs/tidb-ca.pem');

if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_PASSWORD) {
  throw new Error('Missing database environment variables');
}

if (!fs.existsSync(caPath)) {
  throw new Error('TiDB SSL CA certificate is missing');
}

const DB_CONFIG = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 4000),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'natya_billing',

  ssl: {
    ca: fs.readFileSync(caPath),
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  },

  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
  decimalNumbers: true,
};

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool(DB_CONFIG);
  }
  return pool;
}

async function createRootConnection() {
  return mysql.createConnection({
    ...DB_CONFIG,
    database: undefined,
    multipleStatements: true,
  });
}

module.exports = {
  DB_CONFIG,
  getPool,
  createRootConnection,
};
