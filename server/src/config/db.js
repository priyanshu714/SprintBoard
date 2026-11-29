import mongoose from 'mongoose';
import { env } from './env.js';
export async function connectDB() {
  await mongoose.connect(env.mongoUri);
  // Make sure declared indexes (compound, text) exist.
 
  console.log('MongoDB connected');
}
