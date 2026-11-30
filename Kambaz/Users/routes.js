import { nextId } from '../Database/index.js';
const publicUser = (user) => {
  if (!user) return null;
  const { password, ...visible } = user;
  return visible;
};
export function registerUsers(app, db) {
  app.get('/api/users', (_, res) => res.json(db.users.map(publicUser)));
  app.post('/api/users/signin', (req, res) => {
    const { username, password } = req.body;
    if (!String(username || '').trim() || !String(password || '').trim()) return res.status(401).json({ message: 'Invalid credentials' });
    const found = db.users.find((u) => u.username?.toLowerCase() === String(username).trim().toLowerCase());
    // Chapter 4 seed users have no password. Any nonempty password is accepted for the seed demo only.
    if (!found || (found.password && found.password !== password)) return res.status(401).json({ message: 'Invalid credentials' });
    req.session.currentUser = publicUser(found);
    return res.json(req.session.currentUser);
  });
  app.post('/api/users/signup', (req, res) => {
    const { username, password } = req.body;
    if (!String(username || '').trim() || !String(password || '').trim()) return res.status(400).json({ message: 'Username and password required' });
    if (db.users.some((u) => u.username?.toLowerCase() === String(username).trim().toLowerCase())) return res.status(409).json({ message: 'Username already exists' });
    const created = { _id: nextId('U'), firstName: req.body.firstName || username, lastName: req.body.lastName || '',
      username: String(username).trim(), role: req.body.role || 'STUDENT', email: req.body.email || '', password };
    db.users.push(created);
    req.session.currentUser = publicUser(created);
    return res.status(201).json(req.session.currentUser);
  });
  app.get('/api/users/profile', (req, res) => {
    const current = req.session.currentUser;
    return current ? res.json(current) : res.status(401).json({ message: 'Not signed in' });
  });
  app.post('/api/users/signout', (req, res) => req.session.destroy((error) => error ? res.status(500).json({ message: 'Signout failed' }) : res.sendStatus(200)));
  app.put('/api/users/:userId', (req, res) => {
    const found = db.users.find((u) => u._id === req.params.userId);
    if (!found) return res.status(404).json({ message: 'User not found' });
    // Only the authenticated user can change their own profile.
    if (req.session.currentUser?._id !== found._id) return res.status(403).json({ message: 'Not authorized' });
    const { _id, ...changes } = req.body;
    Object.assign(found, changes);
    req.session.currentUser = publicUser(found);
    return res.json(req.session.currentUser);
  });
}
