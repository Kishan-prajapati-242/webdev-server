import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

export const userSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  username: { type: String, required: true, unique: true, trim: true },
  // A scrypt "salt:hash" (see password.js). select: false keeps it out of query results.
  password: { type: String, required: true, select: false },
  firstName: { type: String, default: '' },
  lastName: { type: String, default: '' },
  email: { type: String, default: '' },
  dob: String,
  role: { type: String, enum: ['STUDENT', 'FACULTY', 'TA', 'ADMIN', 'USER'], default: 'STUDENT' },
}, { collection: 'users', versionKey: false });
