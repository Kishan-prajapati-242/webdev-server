import { Module } from './model.js';

export const moduleDao = {
  findModulesForCourse: (courseId) => Module.find({ course: courseId }).lean(),
  findModuleById: (id) => Module.findById(id).lean(),
  createModule: (module) => Module.create(module),
  updateModule: (id, changes) => Module.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean(),
  deleteModule: (id) => Module.findByIdAndDelete(id).lean(),
  deleteModulesForCourse: (courseId) => Module.deleteMany({ course: courseId }),
};
