import { Assignment } from './model.js';

export const assignmentDao = {
  findAssignmentsForCourse: (courseId) => Assignment.find({ course: courseId }).lean(),
  findAssignmentById: (id) => Assignment.findById(id).lean(),
  createAssignment: (assignment) => Assignment.create(assignment),
  updateAssignment: (id, changes) => Assignment.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean(),
  deleteAssignment: (id) => Assignment.findByIdAndDelete(id).lean(),
  deleteAssignmentsForCourse: (courseId) => Assignment.deleteMany({ course: courseId }),
};
