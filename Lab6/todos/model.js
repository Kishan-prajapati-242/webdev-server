import mongoose from 'mongoose';
import { todoSchema } from './schema.js';

export const Todo = mongoose.model('Lab6Todo', todoSchema);
