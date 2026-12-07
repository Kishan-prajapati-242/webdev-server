import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo, server, base;
before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.DATABASE_CONNECTION_STRING = mongo.getUri();
  process.env.SEED_FACULTY_USERNAME = 'teacher-test';
  process.env.SEED_FACULTY_PASSWORD = 'teacher-password-123';
  const { connectDatabase } = await import('../Lab6/connection.js');
  const { seedDatabase } = await import('../Kambaz/Database/seed.js');
  const { app } = await import('../index.js');
  await connectDatabase(); await seedDatabase();
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server?.close(); await mongoose.disconnect(); await mongo?.stop(); });

const client = () => {
  let cookie = '';
  return async (method, path, body) => {
    const response = await fetch(base + path, { method,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    const raw = await response.text(); let data = raw;
    try { data = JSON.parse(raw); } catch { /* empty or plain text response */ }
    return { code: response.status, data };
  };
};
const path = '/api/courses/RS101/pazza';

test('private posts, sanitizing, permissions, folders, answers and nested replies survive refresh', async () => {
  const ada = client(), alan = client(), teacher = client(), outsider = client(), otherCourse = client();
  assert.equal((await ada('GET', `${path}/posts`)).code, 401);
  await ada('POST', '/api/users/signin', { username: 'ada', password: '123' });
  await alan('POST', '/api/users/signin', { username: 'alan', password: '123' });
  await teacher('POST', '/api/users/signin', { username: 'teacher-test', password: 'teacher-password-123' });
  await outsider('POST', '/api/users/signin', { username: 'grace', password: '123' });
  await otherCourse('POST', '/api/users/signin', { username: 'kishan', password: '123' });
  assert.equal((await outsider('GET', `${path}/posts`)).code, 403);
  const folders = (await ada('GET', `${path}/folders`)).data;
  assert.ok(folders.length >= 8);
  assert.equal((await ada('POST', `${path}/folders`, { name: 'not allowed' })).code, 403);
  const folderId = folders[0]._id;
  assert.equal((await ada('POST', `${path}/posts`, { type: 'QUESTION', summary: 'Empty body',
    details: '<p><br></p>', folders: [folderId], audience: 'ALL' })).code, 400);
  assert.equal((await ada('POST', `${path}/posts`, { type: 'QUESTION', summary: 'Bad audience',
    details: '<p>Private</p>', folders: [folderId], audience: 'UNKNOWN' })).code, 400);
  const created = await ada('POST', `${path}/posts`, { type: 'QUESTION', summary: 'Private question',
    details: '<p>Need help</p><script>alert(1)</script>', folders: [folderId], audience: 'SELECTED', visibleTo: ['INSTRUCTORS'] });
  assert.equal(created.code, 201);
  assert.ok(!created.data.details.includes('<script>'));
  const id = created.data._id;
  assert.equal((await alan('GET', `${path}/posts`)).data.length, 0);
  assert.equal((await alan('GET', `${path}/posts/${id}`)).code, 404);
  assert.equal((await teacher('GET', `${path}/posts/${id}`)).data.viewedBy.length, 2);
  assert.equal((await otherCourse('GET', '/api/courses/RS102/pazza/posts')).data.length, 0);
  assert.equal((await alan('PUT', `${path}/posts/${id}`, { summary: 'Bad edit', details: 'text' })).code, 404);
  const answer = await teacher('POST', `${path}/posts/${id}/answers`, { text: '<p>Try this</p>' });
  assert.equal(answer.code, 201);
  assert.equal((await teacher('POST', `${path}/posts/${id}/answers`, { text: 'again' })).code, 400);
  const discussion = await ada('POST', `${path}/posts/${id}/discussions`, { text: 'Follow-up' });
  const reply = await teacher('POST', `${path}/posts/${id}/discussions`, { parent: discussion.data._id, text: 'Reply' });
  assert.equal(reply.code, 201);
  assert.equal((await teacher('PUT', `${path}/posts/${id}/discussions/${discussion.data._id}`, { resolved: true })).data.resolved, true);
  assert.equal((await alan('PUT', `${path}/posts/${id}/discussions/${discussion.data._id}`, { resolved: false })).code, 404);
  const reloaded = (await ada('GET', `${path}/posts/${id}`)).data;
  assert.equal(reloaded.answers.length, 1);
  assert.equal(reloaded.discussions.length, 2);
  assert.equal((await teacher('GET', `${path}/stats`)).data.posts, 1);
  assert.equal((await teacher('DELETE', `${path}/posts/${id}`)).code, 204);
  assert.equal((await ada('GET', `${path}/posts/${id}`)).code, 404);
  const publicPost = await ada('POST', `${path}/posts`, { type: 'QUESTION', summary: 'Public question',
    details: '<p>One answer per group</p>', folders: [folderId], audience: 'ALL' });
  assert.equal(publicPost.code, 201);
  const publicId = publicPost.data._id;
  let listed = (await alan('GET', `${path}/posts`)).data.find((post) => post._id === publicId);
  assert.equal(listed.viewedBy.includes('234'), false);
  assert.equal(listed.answered, false);
  assert.equal(listed.resolved, false);
  assert.equal((await alan('GET', `${path}/posts/${publicId}`)).code, 200);
  listed = (await alan('GET', `${path}/posts`)).data.find((post) => post._id === publicId);
  assert.equal(listed.viewedBy.includes('234'), true);
  assert.equal((await alan('PUT', `${path}/posts/${publicId}/resolution`, { resolved: true })).code, 403);
  assert.equal((await ada('PUT', `${path}/posts/${publicId}/resolution`, { resolved: 'yes' })).code, 400);
  assert.equal((await ada('PUT', `${path}/posts/${publicId}/resolution`, { resolved: true })).data.resolved, true);
  assert.equal((await alan('GET', `${path}/posts`)).data.find((post) => post._id === publicId).resolved, true);
  assert.equal((await teacher('PUT', `${path}/posts/${publicId}/resolution`, { resolved: false })).data.resolved, false);
  assert.equal((await alan('POST', `${path}/posts/${publicId}/answers`, { text: '<p><br></p>' })).code, 400);
  const studentAnswer = await alan('POST', `${path}/posts/${publicId}/answers`, { text: '<p>Start with the modules.</p>' });
  assert.equal(studentAnswer.code, 201);
  assert.equal((await ada('GET', `${path}/posts`)).data.find((post) => post._id === publicId).answered, true);
  assert.equal((await alan('PUT', `${path}/posts/${publicId}/answers/${studentAnswer.data._id}`, { text: '<p>Read module one.</p>' })).code, 200);
  assert.equal((await ada('PUT', `${path}/posts/${publicId}/answers/${studentAnswer.data._id}`, { text: 'not mine' })).code, 403);
  assert.equal((await alan('DELETE', `${path}/posts/${publicId}/answers/${studentAnswer.data._id}`)).code, 204);
  assert.equal((await ada('GET', `${path}/posts`)).data.find((post) => post._id === publicId).answered, false);
  const publicDiscussion = await alan('POST', `${path}/posts/${publicId}/discussions`, { text: 'Clarify the deadline' });
  assert.equal((await alan('PUT', `${path}/posts/${publicId}/discussions/${publicDiscussion.data._id}`, { text: 'Clarify the date', resolved: true })).data.resolved, true);
  assert.equal((await teacher('PUT', `${path}/posts/${publicId}/discussions/${publicDiscussion.data._id}`, { resolved: false })).data.resolved, false);
  assert.equal((await alan('DELETE', `${path}/posts/${publicId}/discussions/${publicDiscussion.data._id}`)).code, 204);
  assert.equal((await teacher('DELETE', `${path}/posts/${publicId}`)).code, 204);
  const selectedPost = await ada('POST', `${path}/posts`, { type: 'NOTE', summary: 'For Alan',
    details: '<p>Only Alan should see this</p>', folders: [folderId], audience: 'SELECTED', visibleTo: ['234'] });
  assert.equal(selectedPost.code, 201);
  assert.equal((await ada('PUT', `${path}/posts/${selectedPost.data._id}/resolution`, { resolved: true })).code, 400);
  assert.equal((await alan('GET', `${path}/posts/${selectedPost.data._id}`)).code, 200);
  assert.equal((await teacher('GET', `${path}/posts/${selectedPost.data._id}`)).code, 404);
  assert.equal((await teacher('GET', `${path}/stats`)).data.posts, 0);
  assert.equal((await ada('DELETE', `${path}/posts/${selectedPost.data._id}`)).code, 204);
  const extra = (await teacher('POST', `${path}/folders`, { name: 'Temporary' })).data;
  const beforeOrder = (await teacher('GET', `${path}/folders`)).data.map((folder) => folder._id);
  const reversed = [...beforeOrder].reverse();
  assert.equal((await ada('PUT', `${path}/folders/order`, { ids: reversed })).code, 403);
  assert.equal((await teacher('PUT', `${path}/folders/order`, { ids: [extra._id] })).code, 400);
  assert.deepEqual((await teacher('PUT', `${path}/folders/order`, { ids: reversed })).data.map((folder) => folder._id), reversed);
  assert.deepEqual((await teacher('GET', `${path}/folders`)).data.map((folder) => folder._id), reversed);
  assert.equal((await teacher('PUT', `${path}/folders/${extra._id}`, { name: folders[0].name.toUpperCase() })).code, 409);
  assert.equal((await teacher('PUT', `${path}/folders/${extra._id}`, { name: 'Renamed' })).data.name, 'Renamed');
  assert.equal((await teacher('DELETE', `${path}/folders/${extra._id}`)).code, 204);
  assert.ok(!(await teacher('GET', `${path}/folders`)).data.some((f) => f._id === extra._id));
});
