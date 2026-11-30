import coursesSeed from './courses.json' with { type: 'json' };
import modulesSeed from './modules.json' with { type: 'json' };
import assignmentsSeed from './assignments.json' with { type: 'json' };
import usersSeed from './users.json' with { type: 'json' };
import enrollmentsSeed from './enrollments.json' with { type: 'json' };

// Chapter 5 deliberately keeps data in server memory. Chapter 6 adds MongoDB.
export const db = {
  courses: structuredClone(coursesSeed),
  modules: structuredClone(modulesSeed),
  assignments: structuredClone(assignmentsSeed),
  users: structuredClone(usersSeed),
  enrollments: structuredClone(enrollmentsSeed),
};
export const nextId = (prefix) => `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
