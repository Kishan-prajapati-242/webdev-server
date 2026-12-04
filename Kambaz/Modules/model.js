import mongoose from 'mongoose';
import { moduleSchema } from './schema.js';

export const Module = mongoose.model('ModuleModel', moduleSchema);
