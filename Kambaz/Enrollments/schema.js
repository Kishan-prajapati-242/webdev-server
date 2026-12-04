import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

export const enrollmentSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  user: { type: String, ref: 'UserModel', required: true },
  course: { type: String, ref: 'CourseModel', required: true },
}, { collection: 'enrollments', versionKey: false });

// A user can be enrolled in a course only once.
enrollmentSchema.index({ user: 1, course: 1 }, { unique: true });
