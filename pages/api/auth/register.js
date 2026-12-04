import bcrypt from 'bcryptjs';
import { z } from 'zod';
import crypto from 'crypto';
import db from '../../../lib/db';

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128)
}).refine((value) => value.password === value.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'POST required' } });
  }

  try {
    const input = registerSchema.parse(req.body);

    const existing = await db.query('SELECT id FROM users WHERE email=$1', [input.email]);
    if (existing.rows[0]) {
      return res.status(409).json({ ok: false, error: { code: 'EMAIL_EXISTS', message: 'An account already exists with this email' } });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(input.password, saltRounds);
    const userId = `user:${crypto.randomUUID()}`;

    await db.query(`INSERT INTO users(id,email,name,password_hash,email_verified_at,registered_at)
                    VALUES($1,$2,$3,$4,NOW(),NOW())`, [userId, input.email, input.name, passwordHash]);

    return res.status(201).json({
      ok: true,
      data: { id: userId, name: input.name, email: input.email }
    });
  } catch (error) {
    if (error?.errors) {
      return res.status(400).json({
        ok: false,
        error: { code: 'VALIDATION_ERROR', message: error.errors[0]?.message || 'Invalid registration data' }
      });
    }

    return res.status(500).json({
      ok: false,
      error: { code: 'REGISTRATION_FAILED', message: 'Account creation failed' }
    });
  }
}
