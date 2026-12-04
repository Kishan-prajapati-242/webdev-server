import { Enrollment } from './model.js';

// populate() swaps the stored id for the referenced document. A deleted
// course or user populates as null, so those rows are dropped.
export const enrollmentDao = {
  findEnrollmentsForUser: (userId) => Enrollment.find({ user: userId }).lean(),
  findEnrollmentsForCourse: (courseId) => Enrollment.find({ course: courseId }).lean(),
  findCoursesForUser: async (userId) => {
    const rows = await Enrollment.find({ user: userId }).populate('course').lean();
    return rows.map((row) => row.course).filter(Boolean);
  },
  findUsersForCourse: async (courseId) => {
    const rows = await Enrollment.find({ course: courseId }).populate('user').lean();
    return rows.map((row) => row.user).filter(Boolean);
  },
  findEnrollment: (userId, courseId) => Enrollment.findOne({ user: userId, course: courseId }).lean(),
  enrollUserInCourse: (userId, courseId) => Enrollment.create({ user: userId, course: courseId }),
  unenrollUserFromCourse: (userId, courseId) => Enrollment.deleteOne({ user: userId, course: courseId }),
  unenrollAllUsersFromCourse: (courseId) => Enrollment.deleteMany({ course: courseId }),
  removeEnrollmentsForUser: (userId) => Enrollment.deleteMany({ user: userId }),
};
