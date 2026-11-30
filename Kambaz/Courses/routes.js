import { nextId } from '../Database/index.js';
export function registerCourses(app, db) {
  app.get('/api/courses', (_, res) => res.json(db.courses));
  app.get('/api/courses/:courseId', (req, res) => {
    const course = db.courses.find((c) => c._id === req.params.courseId);
    return course ? res.json(course) : res.status(404).json({ message: 'Course not found' });
  });
  app.post('/api/courses', (req, res) => {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Course name required' });
    const id = nextId('RS');
    const course = { ...req.body, _id: id, name, number: req.body.number || id,
      description: String(req.body.description || ''), image: req.body.image || '/images/a3-rs101.svg',
      startDate: req.body.startDate || '', term: req.body.term || 'Fall 2026' };
    db.courses.push(course);
    return res.status(201).json(course);
  });
  app.put('/api/courses/:courseId', (req, res) => {
    const course = db.courses.find((c) => c._id === req.params.courseId);
    if (!course) return res.status(404).json({ message: 'Course not found' });
    Object.assign(course, { ...req.body, _id: course._id });
    return res.json(course);
  });
  app.delete('/api/courses/:courseId', (req, res) => {
    const id = req.params.courseId;
    if (!db.courses.some((c) => c._id === id)) return res.status(404).json({ message: 'Course not found' });
    db.courses = db.courses.filter((c) => c._id !== id);
    db.modules = db.modules.filter((m) => m.course !== id);
    db.assignments = db.assignments.filter((a) => a.course !== id);
    db.enrollments = db.enrollments.filter((e) => e.course !== id);
    return res.sendStatus(200);
  });
}
