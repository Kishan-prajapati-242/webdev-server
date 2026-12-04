import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

// Modules keep their own collection, linked to a course by its _id.
export const moduleSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  course: { type: String, ref: 'CourseModel', required: true },
  lessons: { type: Array, default: [] },
}, { collection: 'modules', versionKey: false });
