import { nextId } from '../Database/index.js';
import { asyncRoute } from '../asyncRoute.js';
import { moduleDao } from './dao.js';
import { courseDao } from '../Courses/dao.js';

export function registerModules(app) {
  app.get('/api/courses/:courseId/modules', asyncRoute(async (req, res) => res.json(await moduleDao.findModulesForCourse(req.params.courseId))));
  app.post('/api/courses/:courseId/modules', asyncRoute(async (req, res) => {
    const courseId = req.params.courseId;
    if (!await courseDao.findCourseById(courseId)) return res.status(404).json({ message: 'Course not found' });
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Module name required' });
    const module = await moduleDao.createModule({ ...req.body, _id: nextId('M'), course: courseId, name,
      description: req.body.description || `${name} lessons`, lessons: Array.isArray(req.body.lessons) ? req.body.lessons : [] });
    return res.status(201).json(module);
  }));
  app.get('/api/modules/:moduleId', asyncRoute(async (req, res) => {
    const module = await moduleDao.findModuleById(req.params.moduleId);
    return module ? res.json(module) : res.status(404).json({ message: 'Module not found' });
  }));
  app.put('/api/modules/:moduleId', asyncRoute(async (req, res) => {
    const { _id, course, ...changes } = req.body;
    const module = await moduleDao.updateModule(req.params.moduleId, changes);
    return module ? res.json(module) : res.status(404).json({ message: 'Module not found' });
  }));
  app.delete('/api/modules/:moduleId', asyncRoute(async (req, res) => {
    if (!await moduleDao.deleteModule(req.params.moduleId)) return res.status(404).json({ message: 'Module not found' });
    return res.sendStatus(200);
  }));
}
