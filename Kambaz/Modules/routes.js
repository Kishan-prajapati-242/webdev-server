import { nextId } from '../Database/index.js';
export function registerModules(app, db) {
  app.get('/api/courses/:courseId/modules', (req, res) => res.json(db.modules.filter((m) => m.course === req.params.courseId)));
  app.post('/api/courses/:courseId/modules', (req, res) => {
    const courseId = req.params.courseId;
    if (!db.courses.some((c) => c._id === courseId)) return res.status(404).json({ message: 'Course not found' });
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Module name required' });
    const module = { ...req.body, _id: nextId('M'), course: courseId, name,
      description: req.body.description || `${name} lessons`, lessons: Array.isArray(req.body.lessons) ? req.body.lessons : [] };
    db.modules.push(module);
    return res.status(201).json(module);
  });
  app.get('/api/modules/:moduleId', (req, res) => {
    const module = db.modules.find((m) => m._id === req.params.moduleId);
    return module ? res.json(module) : res.status(404).json({ message: 'Module not found' });
  });
  app.put('/api/modules/:moduleId', (req, res) => {
    const module = db.modules.find((m) => m._id === req.params.moduleId);
    if (!module) return res.status(404).json({ message: 'Module not found' });
    Object.assign(module, { ...req.body, _id: module._id, course: module.course });
    return res.json(module);
  });
  app.delete('/api/modules/:moduleId', (req, res) => {
    if (!db.modules.some((m) => m._id === req.params.moduleId)) return res.status(404).json({ message: 'Module not found' });
    db.modules = db.modules.filter((m) => m._id !== req.params.moduleId);
    return res.sendStatus(200);
  });
}
