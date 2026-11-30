import { nextId } from '../Database/index.js';
export function registerAssignments(app, db) {
  app.get('/api/courses/:courseId/assignments', (req, res) => res.json(db.assignments.filter((a) => a.course === req.params.courseId)));
  app.post('/api/courses/:courseId/assignments', (req, res) => {
    const courseId = req.params.courseId;
    if (!db.courses.some((c) => c._id === courseId)) return res.status(404).json({ message: 'Course not found' });
    if (!String(req.body.title || '').trim()) return res.status(400).json({ message: 'Assignment title required' });
    const assignment = { ...req.body, _id: nextId('A'), course: courseId };
    db.assignments.push(assignment);
    return res.status(201).json(assignment);
  });
  app.get('/api/assignments/:assignmentId', (req, res) => {
    const assignment = db.assignments.find((a) => a._id === req.params.assignmentId);
    return assignment ? res.json(assignment) : res.status(404).json({ message: 'Assignment not found' });
  });
  app.put('/api/assignments/:assignmentId', (req, res) => {
    const assignment = db.assignments.find((a) => a._id === req.params.assignmentId);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    Object.assign(assignment, { ...req.body, _id: assignment._id, course: assignment.course });
    return res.json(assignment);
  });
  app.delete('/api/assignments/:assignmentId', (req, res) => {
    if (!db.assignments.some((a) => a._id === req.params.assignmentId)) return res.status(404).json({ message: 'Assignment not found' });
    db.assignments = db.assignments.filter((a) => a._id !== req.params.assignmentId);
    return res.sendStatus(200);
  });
}
