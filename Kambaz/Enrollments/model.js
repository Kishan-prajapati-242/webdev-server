import mongoose from 'mongoose';
import { enrollmentSchema } from './schema.js';

export const Enrollment = mongoose.model('EnrollmentModel', enrollmentSchema);
