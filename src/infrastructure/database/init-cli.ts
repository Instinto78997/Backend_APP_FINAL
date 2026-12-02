import 'dotenv/config';
import { initializeDatabase } from './initialize-database.js';
import { pool } from './pool.js';

initializeDatabase().catch(error => {
  console.error('Database initialization failed', error);
  process.exitCode = 1;
}).finally(() => pool.end());
