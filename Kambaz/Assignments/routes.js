import { nextId } from '../Database/index.js';
import { asyncRoute } from '../asyncRoute.js';
import { assignmentDao } from './dao.js';
import { courseDao } from '../Courses/dao.js';

export function registerAssignments(app) {
  app.get('/api/courses/:courseId/assignments', asyncRoute(async (req, res) => res.json(await assignmentDao.findAssignmentsForCourse(req.params.courseId))));
  app.post('/api/courses/:courseId/assignments', asyncRoute(async (req, res) => {
    const courseId = req.params.courseId;
    if (!await courseDao.findCourseById(courseId)) return res.status(404).json({ message: 'Course not found' });
    if (!String(req.body.title || '').trim()) return res.status(400).json({ message: 'Assignment title required' });
    const assignment = await assignmentDao.createAssignment({ ...req.body, _id: nextId('A'), course: courseId });
    return res.status(201).json(assignment);
  }));
  app.get('/api/assignments/:assignmentId', asyncRoute(async (req, res) => {
    const assignment = await assignmentDao.findAssignmentById(req.params.assignmentId);
    return assignment ? res.json(assignment) : res.status(404).json({ message: 'Assignment not found' });
  }));
  app.put('/api/assignments/:assignmentId', asyncRoute(async (req, res) => {
    const { _id, course, ...changes } = req.body;
    const assignment = await assignmentDao.updateAssignment(req.params.assignmentId, changes);
    return assignment ? res.json(assignment) : res.status(404).json({ message: 'Assignment not found' });
  }));
  app.delete('/api/assignments/:assignmentId', asyncRoute(async (req, res) => {
    if (!await assignmentDao.deleteAssignment(req.params.assignmentId)) return res.status(404).json({ message: 'Assignment not found' });
    return res.sendStatus(200);
  }));
}
