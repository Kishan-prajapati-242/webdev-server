import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import { pathToFileURL } from 'node:url';
import { db } from './Kambaz/Database/index.js';
import { registerLab5 } from './Lab5/index.js';
import { registerCourses } from './Kambaz/Courses/routes.js';
import { registerModules } from './Kambaz/Modules/routes.js';
import { registerAssignments } from './Kambaz/Assignments/routes.js';
import { registerEnrollments } from './Kambaz/Enrollments/routes.js';
import { registerUsers } from './Kambaz/Users/routes.js';

export const app = express();
const development = process.env.SERVER_ENV === 'development' || process.env.NODE_ENV !== 'production';
const origins = (process.env.CLIENT_URL || 'http://localhost:3000').split(',').map((x) => x.trim());
app.set('trust proxy', 1);
app.use(cors({ origin(origin, callback) {
  if (!origin || origins.includes(origin)) return callback(null, true);
  return callback(new Error(`CORS: disallowed origin ${origin}`));
}, credentials: true }));
app.use(express.json({ limit: '200kb' }));
app.use(session({ secret: process.env.SESSION_SECRET || (development ? 'temporary-local-lab-secret' : 'change-this-on-render'),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: development ? 'lax' : 'none', secure: !development },
}));
app.get('/', (_, res) => res.send('WebDev Server — RESTful APIs for CS5610 A5'));
app.get('/health', (_, res) => res.json({ status: 'ok' }));
registerLab5(app);
registerUsers(app, db);
registerCourses(app, db);
registerModules(app, db);
registerAssignments(app, db);
registerEnrollments(app, db);
app.use((_, res) => res.status(404).json({ message: 'Route not found' }));
app.use((error, _req, res, _next) => {
  console.error(error);
  return res.status(error.status || 500).json({ message: error.message || 'Unexpected error' });
});
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(Number(process.env.PORT || 4000), '0.0.0.0', () =>
    console.log(`A5 server running on port ${process.env.PORT || 4000}`));
}
