import { asyncRoute } from '../asyncRoute.js';
import { enrollmentDao } from './dao.js';
import { userDao } from '../Users/dao.js';
import { courseDao } from '../Courses/dao.js';

export function registerEnrollments(app) {
  // "current" means the signed-in user.
  function resolveUser(req, res) {
    if (req.params.userId !== 'current') return req.params.userId;
    const id = req.session.currentUser?._id;
    if (!id) res.status(401).json({ message: 'Sign in first' });
    return id;
  }
  app.get('/api/users/:userId/courses', asyncRoute(async (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    return res.json(await enrollmentDao.findCoursesForUser(uid));
  }));
  app.get('/api/users/:userId/enrollments', asyncRoute(async (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    return res.json(await enrollmentDao.findEnrollmentsForUser(uid));
  }));
  app.get('/api/courses/:courseId/enrollments', asyncRoute(async (req, res) => res.json(await enrollmentDao.findEnrollmentsForCourse(req.params.courseId))));
  app.post('/api/users/:userId/courses/:courseId', asyncRoute(async (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    const cid = req.params.courseId;
    if (!await userDao.findUserById(uid) || !await courseDao.findCourseById(cid)) return res.status(404).json({ message: 'User or course not found' });
    // Enrolling twice returns the existing enrollment.
    const existing = await enrollmentDao.findEnrollment(uid, cid);
    if (existing) return res.json(existing);
    const enrollment = await enrollmentDao.enrollUserInCourse(uid, cid);
    return res.status(201).json(enrollment);
  }));
  app.delete('/api/users/:userId/courses/:courseId', asyncRoute(async (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    await enrollmentDao.unenrollUserFromCourse(uid, req.params.courseId);
    return res.sendStatus(200);
  }));
  // /users is the Chapter 6 name; /people is the A5 name the client already uses.
  const usersForCourse = asyncRoute(async (req, res) => res.json(await enrollmentDao.findUsersForCourse(req.params.courseId)));
  app.get('/api/courses/:courseId/users', usersForCourse);
  app.get('/api/courses/:courseId/people', usersForCourse);
}
