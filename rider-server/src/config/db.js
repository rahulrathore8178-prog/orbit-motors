import mongoose from 'mongoose';
import { env } from './env.js';

// Accepts BOTH styles of .env:
//  1) MONGODB_URI = full string with credentials  -> used as is
//  2) MONGODB_URI = host only + MONGODB_USERNAME / MONGODB_PASSWORD -> string is built here
const buildMongoUri = () => {
  const { uri, username, password } = env.mongo;
  if (!uri) throw new Error('MONGODB_URI is missing in .env');

  if (/^mongodb(\+srv)?:\/\/[^/]*@/.test(uri)) return uri;

  if (!username || !password) {
    throw new Error('MONGODB_USERNAME and MONGODB_PASSWORD are required when MONGODB_URI has no credentials');
  }
  const scheme = uri.startsWith('mongodb://') ? 'mongodb' : 'mongodb+srv';
  const host = uri.replace(/^mongodb(\+srv)?:\/\//, '');
  return `${scheme}://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host}`;
};

export const connectDB = async () => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(buildMongoUri(), { dbName: env.mongo.dbName });
  console.log(`MongoDB connected (db: ${env.mongo.dbName})`);
};
