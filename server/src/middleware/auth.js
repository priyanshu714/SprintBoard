import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';
import Board from '../models/Board.js';
import { wrap } from './errorHandler.js';

export const signToken = (userId) => jwt.sign({ sub: userId }, env.jwtSecret, { expiresIn: env.jwtExpires });

export async function userFromToken(token) {
  if (!token) return null;
  try {
    const { sub } = jwt.verify(token, env.jwtSecret);
    return await User.findById(sub);
  } catch { return null; }
}

// Accepts HTTP-only cookie OR "Authorization: Bearer <token>"
async function _requireAuth(req, res, next) {
  const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  const user = await userFromToken(req.cookies?.token || bearer);
  if (!user) return res.status(401).json({ message: 'Authentication required' });
  req.user = user;
  next();
}

async function _requireBoardMember(req, res, next) {
  const board = await Board.findById(req.params.boardId);
  if (!board) return res.status(404).json({ message: 'Board not found' });
  const uid = String(req.user._id);
  if (String(board.owner) !== uid && !board.members.some((m) => String(m) === uid))
    return res.status(403).json({ message: 'Not a member of this board' });
  req.board = board;
  next();
}

export const requireAuth = wrap(_requireAuth);
export const requireBoardMember = wrap(_requireBoardMember);
