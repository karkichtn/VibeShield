import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);

export async function connectDatabase() {
  if (!env.mongodbUri) {
    logger.warn('MONGODB_URI is not configured. Database-backed scan endpoints will return 503.');
    return false;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
      autoIndex: true,
    });
    logger.info('Connected to MongoDB');
    return true;
  } catch (err) {
    logger.error('Failed to connect to MongoDB', { message: err.message });
    return false;
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
