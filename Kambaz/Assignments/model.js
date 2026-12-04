import mongoose from 'mongoose';
import { assignmentSchema } from './schema.js';

export const Assignment = mongoose.model('AssignmentModel', assignmentSchema);
