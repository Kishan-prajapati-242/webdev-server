import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

export const assignmentSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  title: { type: String, required: true, trim: true },
  course: { type: String, ref: 'CourseModel', required: true },
  description: { type: String, default: '' },
  points: Number,
  due: String,
  available: String,
  until: String,
}, { collection: 'assignments', versionKey: false });
