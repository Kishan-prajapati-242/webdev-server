import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';

const { Schema } = mongoose;
const options = { timestamps: true };

const folderSchema = new Schema({
  _id: { type: String, default: () => randomUUID() },
  course: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true },
  position: { type: Number, default: 0 },
}, options);
folderSchema.index({ course: 1, name: 1 }, { unique: true });

const postSchema = new Schema({
  _id: { type: String, default: () => randomUUID() },
  course: { type: String, required: true, index: true },
  author: { type: String, required: true },
  authorName: String,
  authorRole: String,
  type: { type: String, enum: ['QUESTION', 'NOTE'], required: true },
  summary: { type: String, required: true, maxlength: 100 },
  details: { type: String, required: true },
  folders: [{ type: String }],
  visibleTo: [{ type: String }],
  viewedBy: [{ type: String }],
  resolved: { type: Boolean, default: false },
}, options);

const answerSchema = new Schema({
  _id: { type: String, default: () => randomUUID() },
  post: { type: String, required: true, index: true },
  author: { type: String, required: true },
  authorName: String,
  authorRole: String,
  text: { type: String, required: true },
}, options);

const discussionSchema = new Schema({
  _id: { type: String, default: () => randomUUID() },
  post: { type: String, required: true, index: true },
  parent: { type: String, default: null },
  author: { type: String, required: true },
  authorName: String,
  text: { type: String, required: true },
  resolved: { type: Boolean, default: false },
}, options);

export const Folder = mongoose.model('PazzaFolder', folderSchema);
export const Post = mongoose.model('PazzaPost', postSchema);
export const Answer = mongoose.model('PazzaAnswer', answerSchema);
export const Discussion = mongoose.model('PazzaDiscussion', discussionSchema);
export const FolderSetup = mongoose.model('PazzaFolderSetup', new Schema({
  _id: String,
  initialized: { type: Boolean, default: true },
}));
