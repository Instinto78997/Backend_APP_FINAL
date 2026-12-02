import bcrypt from 'bcryptjs';
import { pool } from './pool.js';

export async function initializeDatabase(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY, full_name VARCHAR(140) NOT NULL, email VARCHAR(255) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL, student_id VARCHAR(32) NOT NULL, phone VARCHAR(40) NOT NULL DEFAULT '',
      role VARCHAR(100) NOT NULL DEFAULT '', zone VARCHAR(120) NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS inspection_types (id SERIAL PRIMARY KEY, name VARCHAR(80) UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS inspections (
      id BIGSERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sequence_no INTEGER NOT NULL, code VARCHAR(24) NOT NULL, site_name VARCHAR(60) NOT NULL,
      type_id INTEGER NOT NULL REFERENCES inspection_types(id), inspected_at TIMESTAMPTZ NOT NULL,
      status VARCHAR(16) NOT NULL CHECK(status IN ('Conforme','No conforme')), severity VARCHAR(16),
      observations TEXT, follow_up DATE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id,sequence_no), UNIQUE(user_id,code)
    );
    CREATE TABLE IF NOT EXISTS photos (
      id BIGSERIAL PRIMARY KEY, inspection_id BIGINT NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
      storage_name TEXT NOT NULL, url TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS inspections_user_date_idx ON inspections(user_id,inspected_at DESC);
  `);
  for (const name of ['Extintores', 'Instalaciones eléctricas', 'Bodegas', 'Maquinaria']) {
    await pool.query('INSERT INTO inspection_types(name) VALUES($1) ON CONFLICT(name) DO NOTHING', [name]);
  }
  const email = process.env.SEED_EMAIL || 'henry@inspecta.app';
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error('SEED_PASSWORD is required');
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users(full_name,email,password_hash,student_id,phone,role,zone)
     VALUES($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name,password_hash=EXCLUDED.password_hash,
       student_id=EXCLUDED.student_id,phone=EXCLUDED.phone,role=EXCLUDED.role,zone=EXCLUDED.zone`,
    [process.env.SEED_NAME || 'Henry Menendez', email, hash, process.env.SEED_STUDENT_ID || '202302200',
      process.env.SEED_PHONE || '', process.env.SEED_ROLE || 'Inspector de campo', process.env.SEED_ZONE || 'Guatemala'],
  );
  console.log('Database initialized; seed user:', email);
}
