import mongoose from 'mongoose';

export function databaseStatus() {
  const configured = Boolean(process.env.DATABASE_CONNECTION_STRING?.trim());
  const mongo = configured && mongoose.connection.readyState === 1;
  const note = !configured ? 'DATABASE_CONNECTION_STRING is not set' :
    mongo ? 'MongoDB connected' : 'MongoDB is not connected';
  return { mongo, configured, connected: mongo, note };
}

export async function connectDatabase() {
  const uri = process.env.DATABASE_CONNECTION_STRING?.trim();
  if (!uri) {
    console.warn('DATABASE_CONNECTION_STRING is not set. Lab 6 database routes are unavailable.');
    return;
  }
  // Do not queue queries while disconnected or print the URI (it contains credentials).
  mongoose.set('bufferCommands', false);
  await mongoose.connect(uri, { dbName: 'kambaz', serverSelectionTimeoutMS: 15000 });
  console.log('MongoDB connected');
}
