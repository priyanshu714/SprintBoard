import http from 'http';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSockets } from './sockets/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import auth from './routes/auth.js';
import boards from './routes/boards.js';
import lists from './routes/lists.js';
import cards from './routes/cards.js';
import activity from './routes/activity.js';

const app = express();
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', auth);
app.use('/api/boards', boards);
app.use('/api/boards/:boardId/lists', lists);
app.use('/api/boards/:boardId/cards', cards);
app.use('/api/boards/:boardId/activity', activity);
app.use(errorHandler);

const server = http.createServer(app);
app.set('io', initSockets(server));
await connectDB();
server.listen(env.port, () => console.log(`API + Socket.IO on :${env.port}`));
