import { nextId } from '../Database/index.js';
import { asyncRoute } from '../asyncRoute.js';
import { courseDao } from './dao.js';
import { moduleDao } from '../Modules/dao.js';
import { assignmentDao } from '../Assignments/dao.js';
import { enrollmentDao } from '../Enrollments/dao.js';

export function registerCourses(app) {
  app.get('/api/courses', asyncRoute(async (_, res) => res.json(await courseDao.findAllCourses())));
  app.get('/api/courses/:courseId', asyncRoute(async (req, res) => {
    const course = await courseDao.findCourseById(req.params.courseId);
    return course ? res.json(course) : res.status(404).json({ message: 'Course not found' });
  }));
  app.post('/api/courses', asyncRoute(async (req, res) => {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Course name required' });
    const id = nextId('RS');
    const course = await courseDao.createCourse({ ...req.body, _id: id, name, number: req.body.number || id,
      description: String(req.body.description || ''), image: req.body.image || '/images/a3-rs101.svg',
      startDate: req.body.startDate || '', term: req.body.term || 'Fall 2026' });
    return res.status(201).json(course);
  }));
  app.put('/api/courses/:courseId', asyncRoute(async (req, res) => {
    const { _id, ...changes } = req.body;
    const course = await courseDao.updateCourse(req.params.courseId, changes);
    return course ? res.json(course) : res.status(404).json({ message: 'Course not found' });
  }));
  app.delete('/api/courses/:courseId', asyncRoute(async (req, res) => {
    const id = req.params.courseId;
    if (!await courseDao.deleteCourse(id)) return res.status(404).json({ message: 'Course not found' });
    // Remove the course's modules, assignments and enrollments with it, as in A5.
    await Promise.all([moduleDao.deleteModulesForCourse(id), assignmentDao.deleteAssignmentsForCourse(id),
      enrollmentDao.unenrollAllUsersFromCourse(id)]);
    return res.sendStatus(200);
  }));
}
