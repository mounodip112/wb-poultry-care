
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

pool.on('connect', () => {
  console.log('Connected to Neon PostgreSQL successfully!');
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL connection error:', error);
});

module.exports = pool;
