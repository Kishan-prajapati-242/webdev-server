import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

// Dates stay strings ("2026-09-09") so they fit <input type="date"> on the client.
export const courseSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  name: { type: String, required: true, trim: true },
  number: String,
  description: { type: String, default: '' },
  image: String,
  term: String,
  startDate: String,
  endDate: String,
  credits: Number,
  department: String,
}, { collection: 'courses', versionKey: false });
