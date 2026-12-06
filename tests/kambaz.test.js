// End-to-end tests: the real Express app over HTTP, backed by a throwaway MongoDB
// (mongodb-memory-server, a dev dependency). Never touches a real database.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod, server, base, connectDatabase, seedDatabase, User;
// Throwaway values for the test database only.
const FACULTY = { username: 'test-instructor', password: 'test-faculty-pass' };

before(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.DATABASE_CONNECTION_STRING = mongod.getUri();
  process.env.SEED_FACULTY_USERNAME = FACULTY.username;
  process.env.SEED_FACULTY_PASSWORD = FACULTY.password;
  ({ User } = await import('../Kambaz/Users/model.js'));
  ({ connectDatabase } = await import('../Lab6/connection.js'));
  ({ seedDatabase } = await import('../Kambaz/Database/seed.js'));
  const { app } = await import('../index.js');
  await connectDatabase();
  await seedDatabase();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongod?.stop();
});

// A tiny client that keeps one session cookie, like a browser tab.
function client() {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* plain text such as "OK" */ }
    return { code: res.status, data };
  };
}
const call = client();
const probe = (label) => `kambaz-a6-check-${label}-${Date.now()}`;

test('status reports a live MongoDB connection', async () => {
  const { data } = await call('GET', '/lab6/status');
  assert.equal(data.mongo, true);
  assert.equal(data.configured, true);
});

test('courses come from the database and CRUD persists', async () => {
  const courses = (await call('GET', '/api/courses')).data;
  assert.ok(courses.length >= 3 && courses.every((c) => c._id && c.name));
  const name = probe('course');
  const created = await call('POST', '/api/courses', { _id: '', name, number: 'TEST' });
  assert.equal(created.code, 201);
  const id = created.data._id;
  assert.ok(id);
  assert.ok((await call('GET', '/api/courses')).data.some((c) => c._id === id && c.name === name));
  await call('PUT', `/api/courses/${id}`, { name: `${name}-renamed` });
  assert.equal((await call('GET', `/api/courses/${id}`)).data.name, `${name}-renamed`);
  assert.equal((await call('DELETE', `/api/courses/${id}`)).code, 200);
  assert.ok(!(await call('GET', '/api/courses')).data.some((c) => c._id === id));
  assert.equal((await call('GET', `/api/courses/${id}`)).code, 404);
});

test('modules are per course and CRUD persists', async () => {
  const a = (await call('GET', '/api/courses/RS101/modules')).data;
  const b = (await call('GET', '/api/courses/RS102/modules')).data;
  assert.ok(a.length && b.length && a.every((m) => m.course === 'RS101') && b.every((m) => m.course === 'RS102'));
  assert.ok(a[0].lessons.length > 0);
  const name = probe('module');
  const created = (await call('POST', '/api/courses/RS101/modules', { name })).data;
  assert.ok((await call('GET', '/api/courses/RS101/modules')).data.some((m) => m._id === created._id));
  assert.ok(!(await call('GET', '/api/courses/RS102/modules')).data.some((m) => m._id === created._id));
  await call('PUT', `/api/modules/${created._id}`, { name: `${name}-renamed` });
  assert.ok((await call('GET', '/api/courses/RS101/modules')).data.some((m) => m.name === `${name}-renamed`));
  assert.equal((await call('DELETE', `/api/modules/${created._id}`)).code, 200);
  assert.ok(!(await call('GET', '/api/courses/RS101/modules')).data.some((m) => m._id === created._id));
  assert.equal((await call('POST', '/api/courses/NOPE/modules', { name })).code, 404);
});

test('assignments CRUD persists', async () => {
  assert.ok(Array.isArray((await call('GET', '/api/courses/RS101/assignments')).data));
  const title = probe('assignment');
  const created = await call('POST', '/api/courses/RS101/assignments', { _id: '', title, points: 10, due: '2026-12-06' });
  assert.equal(created.code, 201);
  const id = created.data._id;
  assert.equal((await call('GET', `/api/assignments/${id}`)).data.title, title);
  await call('PUT', `/api/assignments/${id}`, { title: `${title}-renamed`, points: 20 });
  const updated = (await call('GET', '/api/courses/RS101/assignments')).data.find((x) => x._id === id);
  assert.equal(updated.title, `${title}-renamed`);
  assert.equal(updated.points, 20);
  assert.equal((await call('DELETE', `/api/assignments/${id}`)).code, 200);
  assert.ok(!(await call('GET', '/api/courses/RS101/assignments')).data.some((x) => x._id === id));
});

test('user queries: all, by id, by role, by partial name, never with passwords', async () => {
  const all = (await call('GET', '/api/users')).data;
  assert.ok(all.length >= 2);
  assert.ok(all.every((u) => u.password === undefined));
  assert.equal((await call('GET', '/api/users/123')).data.username, 'ada');
  assert.equal((await call('GET', '/api/users/nobody')).code, 404);
  const faculty = (await call('GET', '/api/users?role=FACULTY')).data;
  assert.ok(faculty.length >= 1 && faculty.every((u) => u.role === 'FACULTY'));
  const byName = (await call('GET', '/api/users?name=LOVE')).data;
  assert.deepEqual(byName.map((u) => u.username), ['ada']);
  assert.equal((await call('GET', '/api/users?name=(')).code, 200); // regex characters are escaped
});

test('signup, duplicate signup, signin, profile, update and delete', async () => {
  const tab = client(), other = client();
  const username = probe('user');
  // Asking for FACULTY at signup still creates a student.
  const signup = await tab('POST', '/api/users/signup', { username, password: 'pw1', role: 'FACULTY' });
  assert.equal(signup.code, 201);
  assert.equal(signup.data.password, undefined);
  assert.equal(signup.data.role, 'STUDENT');
  const id = signup.data._id;
  const stored = (await User.findById(id).select('+password').lean()).password;
  assert.notEqual(stored, 'pw1');
  assert.match(stored, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  assert.ok((await call('GET', '/api/users')).data.some((u) => u._id === id));
  const count = (await call('GET', '/api/users')).data.length;
  assert.equal((await other('POST', '/api/users/signup', { username, password: 'pw2' })).code, 409);
  assert.equal((await call('GET', '/api/users')).data.length, count);

  assert.equal((await other('POST', '/api/users/signin', { username, password: 'wrong' })).code, 401);
  assert.equal((await other('POST', '/api/users/signin', { username, password: 'PW1' })).code, 401); // case-sensitive
  const signin = await other('POST', '/api/users/signin', { username: username.toUpperCase(), password: 'pw1' });
  assert.equal(signin.data._id, id);
  assert.equal((await other('GET', '/api/users/profile')).data._id, id);

  // Chapter 6's People CRUD routes accept updates without a profile session.
  const anonymousUpdate = await call('PUT', `/api/users/${id}`, { firstName: 'Mallory', role: 'ADMIN', password: 'tamper' });
  assert.equal(anonymousUpdate.code, 200);
  assert.equal(anonymousUpdate.data.firstName, 'Mallory');
  assert.equal(anonymousUpdate.data.role, 'STUDENT');
  const updated = await tab('PUT', `/api/users/${id}`, { firstName: 'Probe', password: '' });
  assert.equal(updated.data.firstName, 'Probe');
  assert.equal((await call('GET', `/api/users/${id}`)).data.firstName, 'Probe');
  assert.equal((await tab('POST', '/api/users/signin', { username, password: 'pw1' })).code, 200); // blank kept the password
  // Users cannot change their own role.
  const promoted = await tab('PUT', `/api/users/${id}`, { role: 'FACULTY', lastName: 'Tester' });
  assert.equal(promoted.data.role, 'STUDENT');
  assert.equal((await call('GET', `/api/users/${id}`)).data.role, 'STUDENT');
  assert.equal((await tab('GET', '/api/users/profile')).data.role, 'STUDENT');
  // A new password is hashed too, and the old one stops working.
  await tab('PUT', `/api/users/${id}`, { password: 'pw-new' });
  assert.notEqual((await User.findById(id).select('+password').lean()).password, 'pw-new');
  assert.equal((await other('POST', '/api/users/signin', { username, password: 'pw1' })).code, 401);
  assert.equal((await other('POST', '/api/users/signin', { username, password: 'pw-new' })).code, 200);

  assert.equal((await tab('DELETE', `/api/users/${id}`)).code, 200);
  assert.equal((await call('GET', `/api/users/${id}`)).code, 404);
  assert.equal((await tab('GET', '/api/users/profile')).code, 401);
  const disposable = await call('POST', '/api/users', { username: probe('delete'), password: 'pw' });
  assert.equal(disposable.code, 201);
  assert.equal((await call('DELETE', `/api/users/${disposable.data._id}`)).code, 200);
  assert.equal((await call('GET', `/api/users/${disposable.data._id}`)).code, 404);
});

test('POST /api/users creates a student without signing in', async () => {
  const tab = client();
  const username = probe('created');
  const created = await tab('POST', '/api/users', { username, password: 'pw', role: 'ADMIN' });
  assert.equal(created.code, 201);
  assert.equal(created.data.role, 'STUDENT');
  assert.equal((await tab('POST', '/api/users', { username, password: 'pw' })).code, 409);
  assert.equal((await tab('GET', '/api/users/profile')).code, 401);
  await User.findByIdAndDelete(created.data._id); // test cleanup
});

test('seed accounts: hashed passwords, students in JSON, instructor only from env', async () => {
  const tab = client();
  assert.equal((await tab('POST', '/api/users/signin', { username: 'ada', password: 'anything' })).code, 401);
  assert.equal((await tab('POST', '/api/users/signin', { username: 'ada', password: '123' })).data.role, 'STUDENT');
  assert.notEqual((await User.findById('123').select('+password').lean()).password, '123');
  const faculty = await tab('POST', '/api/users/signin', FACULTY);
  assert.equal(faculty.data.role, 'FACULTY');
  assert.equal((await tab('GET', '/api/users/current/courses')).data.length, 4);
  assert.deepEqual((await call('GET', '/api/users?role=FACULTY')).data.map((u) => u.username), [FACULTY.username]);
  assert.equal((await call('GET', '/api/users?role[$ne]=x')).data.length, 0); // no query operators via ?role
});

test('enroll and unenroll persist and show in course users', async () => {
  const tab = client();
  const user = (await tab('POST', '/api/users/signup', { username: probe('enroll'), password: 'pw' })).data;
  assert.equal((await call('POST', `/api/users/${user._id}/courses/RS101`)).code, 201);
  assert.equal((await call('POST', `/api/users/${user._id}/courses/RS101`)).code, 200); // second time: same enrollment
  assert.equal((await call('GET', `/api/courses/RS101/enrollments`)).data.filter((e) => e.user === user._id).length, 1);
  assert.ok((await call('GET', '/api/courses/RS101/users')).data.some((u) => u._id === user._id));
  assert.ok((await call('GET', '/api/courses/RS101/people')).data.some((u) => u._id === user._id));
  assert.ok((await call('GET', `/api/users/${user._id}/courses`)).data.some((c) => c._id === 'RS101'));
  assert.equal((await call('DELETE', `/api/users/${user._id}/courses/RS101`)).code, 200);
  assert.ok(!(await call('GET', '/api/courses/RS101/users')).data.some((u) => u._id === user._id));
  assert.equal((await call('GET', '/api/users/current/courses')).code, 401);
  assert.equal((await tab('DELETE', `/api/users/${user._id}`)).code, 200);
});

test('seeding again inserts nothing and keeps changed documents', async () => {
  await call('PUT', '/api/courses/RS101', { description: 'Changed by a user' });
  const summary = await seedDatabase();
  assert.ok(Object.values(summary).every((s) => s.inserted === 0));
  assert.equal((await call('GET', '/api/courses/RS101')).data.description, 'Changed by a user');
});

test('data survives a reconnect, and the API refuses to run without MongoDB', async () => {
  const name = probe('reconnect');
  const id = (await call('POST', '/api/courses', { name })).data._id;
  await mongoose.disconnect();
  assert.equal((await call('GET', '/api/courses')).code, 503);
  assert.equal((await call('POST', '/api/users/signin', { username: 'ada', password: '123' })).code, 503);
  await connectDatabase();
  assert.equal((await call('GET', `/api/courses/${id}`)).data.name, name);
  await call('DELETE', `/api/courses/${id}`);
});
