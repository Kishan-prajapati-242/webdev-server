import mongoose from 'mongoose';
import { courseSchema } from './schema.js';

export const Course = mongoose.model('CourseModel', courseSchema);
