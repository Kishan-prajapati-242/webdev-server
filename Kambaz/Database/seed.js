// Inserts the JSON seed data into MongoDB. Safe to run repeatedly: a document is
// added only when its _id is missing, and existing documents are never changed or deleted.
// The student accounts in users.json share a public demo password. The instructor
// account is not in the repository: it is created only when SEED_FACULTY_USERNAME and
// SEED_FACULTY_PASSWORD are set, and is enrolled in every seed course.
// Usage: npm run seed   (reads DATABASE_CONNECTION_STRING and the SEED_FACULTY_* values from .env)
import 'dotenv/config';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDatabase } from '../../Lab6/connection.js';
import { User } from '../Users/model.js';
import { Course } from '../Courses/model.js';
import { Module } from '../Modules/model.js';
import { Assignment } from '../Assignments/model.js';
import { Enrollment } from '../Enrollments/model.js';
import { hashPassword } from '../Users/password.js';
import users from './users.json' with { type: 'json' };
import courses from './courses.json' with { type: 'json' };
import modules from './modules.json' with { type: 'json' };
import assignments from './assignments.json' with { type: 'json' };
import enrollments from './enrollments.json' with { type: 'json' };

const FACULTY_ID = 'F001';

function facultyAccount() {
  const username = process.env.SEED_FACULTY_USERNAME?.trim();
  const password = process.env.SEED_FACULTY_PASSWORD || '';
  if (!username && !password) return null;
  if (!username || password.length < 8) throw new Error('Set SEED_FACULTY_USERNAME and a SEED_FACULTY_PASSWORD of at least 8 characters');
  return { _id: FACULTY_ID, username, password, firstName: 'Course', lastName: 'Instructor', role: 'FACULTY', email: '' };
}

export async function seedDatabase() {
  const faculty = facultyAccount();
  const seedUsers = faculty ? [...users, faculty] : users;
  // Hash before inserting. $setOnInsert below means an existing user's password is never replaced.
  const hashedUsers = await Promise.all(seedUsers.map(async (user) => ({ ...user, password: await hashPassword(user.password) })));
  const seedEnrollments = faculty ? [...enrollments,
    ...courses.map((course) => ({ _id: `E-${FACULTY_ID}-${course._id}`, user: FACULTY_ID, course: course._id }))] : enrollments;
  const collections = [[User, hashedUsers], [Course, courses], [Module, modules], [Assignment, assignments], [Enrollment, seedEnrollments]];

  const summary = {};
  for (const [model, docs] of collections) {
    await model.init(); // build unique indexes before inserting
    const operations = docs.map((doc) => ({ updateOne: { filter: { _id: doc._id }, update: { $setOnInsert: doc }, upsert: true } }));
    try {
      const result = await model.bulkWrite(operations, { ordered: false });
      summary[model.collection.name] = { inserted: result.upsertedCount, alreadyPresent: docs.length - result.upsertedCount };
    } catch (error) {
      // E.g. a seed username already taken by a different user: skip that document, keep the rest.
      if (!error.writeErrors) throw error;
      summary[model.collection.name] = { inserted: error.result.upsertedCount, skipped: error.writeErrors.length };
    }
  }
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.env.DATABASE_CONNECTION_STRING?.trim()) throw new Error('DATABASE_CONNECTION_STRING is not set');
    await connectDatabase();
    console.table(await seedDatabase());
  } catch (error) {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
