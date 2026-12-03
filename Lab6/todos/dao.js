import { Todo } from './model.js';

// Every operation reads or writes MongoDB; no in-memory fallback.
export const todoDao = {
  findAll: (filter = {}) => Todo.find(filter).sort({ createdAt: 1, _id: 1 }).lean(),
  findById: (id) => Todo.findById(id).lean(),
  create: (fields) => Todo.create(fields),
  update: (id, changes) => Todo.findByIdAndUpdate(id, { $set: changes }, {
    new: true, runValidators: true,
  }).lean(),
  remove: (id) => Todo.findByIdAndDelete(id).lean(),
};
