require('dotenv').config();

const mysql = require('mysql2/promise');

async function testConnection() {
  let connection;

  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 4000),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: {
        minVersion: 'TLSv1.2',
      },
    });

    console.log('TiDB connected successfully!');

    await connection.query('CREATE DATABASE IF NOT EXISTS natya_billing');

    console.log('Database natya_billing is ready!');
  } catch (error) {
    console.error('Connection failed:', error.message);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

testConnection();
