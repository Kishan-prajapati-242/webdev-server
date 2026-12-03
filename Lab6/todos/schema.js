import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

export const todoSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  title: { type: String, required: true, trim: true, maxlength: 300 },
  description: { type: String, default: '', maxlength: 2000 },
  completed: { type: Boolean, default: false },
}, { collection: 'todos', timestamps: true, versionKey: false, bufferCommands: false });
