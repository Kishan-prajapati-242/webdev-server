import { Course } from './model.js';

export const courseDao = {
  findAllCourses: () => Course.find().lean(),
  findCourseById: (id) => Course.findById(id).lean(),
  createCourse: (course) => Course.create(course),
  updateCourse: (id, changes) => Course.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean(),
  deleteCourse: (id) => Course.findByIdAndDelete(id).lean(),
};
