import { nextId } from '../Database/index.js';
import { asyncRoute } from '../asyncRoute.js';
import { userDao } from './dao.js';
import { enrollmentDao } from '../Enrollments/dao.js';

// New accounts are always students. Instructor accounts come only from the seed (see seed.js).
async function createStudent(body) {
  const { username, password } = body;
  if (!String(username || '').trim() || !String(password || '').trim()) return { code: 400, message: 'Username and password required' };
  if (await userDao.findUserByUsername(String(username).trim())) return { code: 409, message: 'Username already exists' };
  const user = await userDao.createUser({ _id: nextId('U'), firstName: body.firstName || username, lastName: body.lastName || '',
    username: String(username).trim(), role: 'STUDENT', email: body.email || '', password: String(password) });
  return { user };
}
// Profile fields a user may change; role is deliberately not one of them.
const EDITABLE = ['username', 'firstName', 'lastName', 'email', 'dob'];

export function registerUsers(app) {
  // ?role=FACULTY filters by role; ?name=ad matches part of a first or last name.
  app.get('/api/users', asyncRoute(async (req, res) => {
    const { role, name } = req.query;
    if (role) return res.json(await userDao.findUsersByRole(String(role)));
    if (name) return res.json(await userDao.findUsersByPartialName(String(name)));
    return res.json(await userDao.findAllUsers());
  }));
  app.post('/api/users/signin', asyncRoute(async (req, res) => {
    const { username, password } = req.body;
    if (!String(username || '').trim() || !String(password || '')) return res.status(401).json({ message: 'Invalid credentials' });
    const found = await userDao.findUserByCredentials(String(username).trim(), String(password));
    if (!found) return res.status(401).json({ message: 'Invalid credentials' });
    req.session.currentUser = found;
    return res.json(found);
  }));
  app.post('/api/users/signup', asyncRoute(async (req, res) => {
    const { user, code, message } = await createStudent(req.body);
    if (!user) return res.status(code).json({ message });
    req.session.currentUser = user;
    return res.status(201).json(user);
  }));
  // Chapter 6 "create user": like signup, but does not sign the new user in.
  app.post('/api/users', asyncRoute(async (req, res) => {
    const { user, code, message } = await createStudent(req.body);
    return user ? res.status(201).json(user) : res.status(code).json({ message });
  }));
  app.get('/api/users/profile', (req, res) => {
    const current = req.session.currentUser;
    return current ? res.json(current) : res.status(401).json({ message: 'Not signed in' });
  });
  app.post('/api/users/signout', (req, res) => req.session.destroy((error) => error ? res.status(500).json({ message: 'Signout failed' }) : res.sendStatus(200)));
  // Registered after /api/users/profile so "profile" is not read as a user id.
  app.get('/api/users/:userId', asyncRoute(async (req, res) => {
    const user = await userDao.findUserById(req.params.userId);
    return user ? res.json(user) : res.status(404).json({ message: 'User not found' });
  }));
  app.put('/api/users/:userId', asyncRoute(async (req, res) => {
    // Only the authenticated user can change their own profile.
    if (req.session.currentUser?._id !== req.params.userId) return res.status(403).json({ message: 'Not authorized' });
    const changes = Object.fromEntries(EDITABLE.filter((key) => key in req.body).map((key) => [key, req.body[key]]));
    if (typeof req.body.password === 'string' && req.body.password) changes.password = req.body.password; // blank keeps the old one
    const updated = await userDao.updateUser(req.params.userId, changes);
    if (!updated) return res.status(404).json({ message: 'User not found' });
    req.session.currentUser = updated;
    return res.json(updated);
  }));
  app.delete('/api/users/:userId', asyncRoute(async (req, res) => {
    // Same rule as updates: a signed-in user can delete only their own account.
    if (req.session.currentUser?._id !== req.params.userId) return res.status(403).json({ message: 'Not authorized' });
    const deleted = await userDao.deleteUser(req.params.userId);
    if (!deleted) return res.status(404).json({ message: 'User not found' });
    await enrollmentDao.removeEnrollmentsForUser(req.params.userId);
    delete req.session.currentUser;
    return res.sendStatus(200);
  }));
}
