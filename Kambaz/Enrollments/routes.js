import { nextId } from '../Database/index.js';
export function registerEnrollments(app, db) {
  function resolveUser(req, res) {
    if (req.params.userId !== 'current') return req.params.userId;
    const id = req.session.currentUser?._id;
    if (!id) res.status(401).json({ message: 'Sign in first' });
    return id;
  }
  app.get('/api/users/:userId/courses', (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    const registered = new Set(db.enrollments.filter((e) => e.user === uid).map((e) => e.course));
    return res.json(db.courses.filter((c) => registered.has(c._id)));
  });
  app.get('/api/users/:userId/enrollments', (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    return res.json(db.enrollments.filter((e) => e.user === uid));
  });
  app.get('/api/courses/:courseId/enrollments', (req, res) => res.json(db.enrollments.filter((e) => e.course === req.params.courseId)));
  app.post('/api/users/:userId/courses/:courseId', (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    const cid = req.params.courseId;
    if (!db.users.some((u) => u._id === uid) || !db.courses.some((c) => c._id === cid)) return res.status(404).json({ message: 'User or course not found' });
    const existing = db.enrollments.find((e) => e.user === uid && e.course === cid);
    if (existing) return res.json(existing);
    const enrollment = { _id: nextId('E'), user: uid, course: cid };
    db.enrollments.push(enrollment);
    return res.status(201).json(enrollment);
  });
  app.delete('/api/users/:userId/courses/:courseId', (req, res) => {
    const uid = resolveUser(req, res);
    if (!uid) return;
    db.enrollments = db.enrollments.filter((e) => !(e.user === uid && e.course === req.params.courseId));
    return res.sendStatus(200);
  });
  app.get('/api/courses/:courseId/people', (req, res) => {
    const ids = new Set(db.enrollments.filter((e) => e.course === req.params.courseId).map((e) => e.user));
    return res.json(db.users.filter((u) => ids.has(u._id)).map(({ password, ...user }) => user));
  });
}
