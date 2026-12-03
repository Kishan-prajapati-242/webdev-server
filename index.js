import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import { pathToFileURL } from 'node:url';
import { connectDatabase, databaseStatus } from './Lab6/connection.js';
import { registerLab6 } from './Lab6/routes.js';
import { todoDao } from './Lab6/todos/dao.js';
import { db } from './Kambaz/Database/index.js';
import { registerLab5 } from './Lab5/index.js';
import { registerCourses } from './Kambaz/Courses/routes.js';
import { registerModules } from './Kambaz/Modules/routes.js';
import { registerAssignments } from './Kambaz/Assignments/routes.js';
import { registerEnrollments } from './Kambaz/Enrollments/routes.js';
import { registerUsers } from './Kambaz/Users/routes.js';

export const app = express();
const development = process.env.SERVER_ENV === 'development' || process.env.NODE_ENV !== 'production';
const origins = (process.env.CLIENT_URL || 'http://localhost:3000').split(',').map((x) => {
  try { return new URL(x.trim()).origin; } catch { return x.trim(); }
});
app.set('trust proxy', 1);
app.use(cors({ origin(origin, callback) {
  if (!origin || origins.includes(origin)) return callback(null, true);
  return callback(Object.assign(new Error('Origin is not allowed'), { status: 403 }));
}, credentials: true }));
app.use(express.json({ limit: '200kb' }));
app.use(session({ secret: process.env.SESSION_SECRET || (development ? 'temporary-local-lab-secret' : 'change-this-on-render'),
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: development ? 'lax' : 'none', secure: !development },
}));
app.get('/', (_, res) => res.send('WebDev Server — CS5610 Chapter 6'));
app.get('/health', (_, res) => res.json({ status: 'ok' }));
registerLab5(app);
registerLab6(app, todoDao, databaseStatus);
// Kambaz routes still use the A5 data source in milestone 1.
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
  try {
    await connectDatabase();
    app.listen(Number(process.env.PORT || 4000), '0.0.0.0', () =>
      console.log(`Chapter 6 server running on port ${process.env.PORT || 4000}`));
  } catch {
    console.error('MongoDB startup failed. Check DATABASE_CONNECTION_STRING and Atlas network access.');
    process.exitCode = 1;
  }
}
