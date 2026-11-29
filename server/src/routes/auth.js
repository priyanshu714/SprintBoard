import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { wrap } from '../middleware/errorHandler.js';
import { registerSchema, loginSchema } from '../validators/schemas.js';
import { env } from '../config/env.js';

const r = Router();
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: env.isProd, maxAge: 7 * 864e5 };
const pub = (u) => ({ _id: u._id, name: u.name, email: u.email, avatarUrl: u.avatarUrl, role: u.role });
const issue = (res, u) => { const token = signToken(u._id); res.cookie('token', token, cookieOpts); res.json({ user: pub(u), token }); };

r.post('/register', validate(registerSchema), wrap(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) return res.status(409).json({ message: 'Email already registered' });
  const u = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10), avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}` });
  issue(res, u);
}));
r.post('/login', validate(loginSchema), wrap(async (req, res) => {
  const u = await User.findOne({ email: req.body.email }).select('+passwordHash');
  if (!u || !(await bcrypt.compare(req.body.password, u.passwordHash))) return res.status(401).json({ message: 'Invalid credentials' });
  issue(res, u);
}));
r.post('/logout', (req, res) => { res.clearCookie('token'); res.json({ ok: true }); });
r.get('/me', requireAuth, (req, res) => res.json({ user: pub(req.user) }));
export default r;
