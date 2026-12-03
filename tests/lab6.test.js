import test from 'node:test';
import assert from 'node:assert/strict';
import { registerLab6 } from '../Lab6/routes.js';

// Isolated handler tests. This fake DAO is for tests only, never for production.
function harness(mongo = true) {
  const records = new Map(); let sequence = 0;
  const dao = {
    findAll: async (filter) => [...records.values()].filter(r => filter.completed === undefined || r.completed === filter.completed),
    findById: async (id) => records.get(id),
    create: async (fields) => { const row = { _id: String(++sequence), completed: false, description: '', ...fields }; records.set(row._id, row); return row; },
    update: async (id, fields) => { if (!records.has(id)) return null; const row = { ...records.get(id), ...fields }; records.set(id, row); return row; },
    remove: async (id) => { const row = records.get(id); records.delete(id); return row; },
  };
  const routes = [];
  const app = Object.fromEntries(['get', 'post', 'put', 'patch', 'delete'].map(method => [method, (path, handle) => routes.push({ method, path, handle })]));
  registerLab6(app, dao, () => ({ mongo, configured: mongo, note: mongo ? 'MongoDB connected' : 'DATABASE_CONNECTION_STRING is not set' }));
  const call = async (method, uri, body = {}) => {
    const url = new URL(uri, 'http://localhost');
    const parts = url.pathname.split('/');
    const route = routes.find(r => r.method === method.toLowerCase() && r.path.split('/').length === parts.length && r.path.split('/').every((p, i) => p.startsWith(':') || p === parts[i]));
    assert.ok(route, `No route for ${method} ${uri}`);
    const params = Object.fromEntries(route.path.split('/').flatMap((p, i) => p.startsWith(':') ? [[p.slice(1), decodeURIComponent(parts[i])]] : []));
    const res = { code: 200, data: null, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
    await route.handle({ query: Object.fromEntries(url.searchParams), params, body }, res, (error) => { throw error; });
    return res;
  };
  return { call, dao, records };
}

test('connection status and disconnected writes', async () => {
  const { call, records } = harness(false);
  assert.equal((await call('GET', '/lab6/status')).data.mongo, false);
  assert.equal((await call('GET', '/lab6/todos')).code, 503);
  assert.equal((await call('POST', '/lab6/todos', { title: 'Not saved' })).code, 503);
  assert.equal(records.size, 0);
});

test('create, read by id, list, update, filter, delete', async () => {
  const { call } = harness();
  assert.equal((await call('GET', '/lab6/status')).data.mongo, true);
  const a = await call('POST', '/lab6/todos', { title: 'Kishan - lab test', completed: false });
  assert.equal(a.code, 201); assert.ok(a.data._id); assert.equal(a.data.id, a.data._id);
  const b = await call('POST', '/lab6/todos', { title: 'Other', completed: false });
  const path = `/lab6/todos/${a.data._id}`;
  assert.equal((await call('GET', path)).data.title, 'Kishan - lab test');
  assert.equal((await call('GET', '/lab6/todos')).data.length, 2);
  const updated = await call('PUT', path, { title: 'Edited', completed: true });
  assert.equal(updated.data.title, 'Edited'); assert.equal(updated.data.completed, true);
  assert.deepEqual((await call('GET', '/lab6/todos?completed=true')).data.map(r => r._id), [a.data._id]);
  assert.deepEqual((await call('GET', '/lab6/todos?completed=false')).data.map(r => r._id), [b.data._id]);
  assert.equal((await call('PATCH', path, { description: 'Updated description' })).data.description, 'Updated description');
  assert.equal((await call('DELETE', path)).code, 200);
  assert.equal((await call('GET', path)).code, 404);
  assert.deepEqual((await call('GET', '/lab6/todos')).data.map(r => r._id), [b.data._id]);
});

test('reject invalid fields and unknown documents', async () => {
  const { call } = harness();
  assert.equal((await call('POST', '/lab6/todos', { title: '   ' })).code, 400);
  assert.equal((await call('POST', '/lab6/todos', { title: 'Valid', completed: 'false' })).code, 400);
  assert.equal((await call('GET', '/lab6/todos?completed=maybe')).code, 400);
  assert.equal((await call('PUT', '/lab6/todos/missing', { title: 'Valid' })).code, 404);
  assert.equal((await call('DELETE', '/lab6/todos/missing')).code, 404);
  const created = await call('POST', '/lab6/todos', { title: 'Valid', _id: 'override' });
  assert.notEqual(created.data._id, 'override');
  assert.equal((await call('PUT', `/lab6/todos/${created.data._id}`, { _id: 'override' })).code, 400);
});

test('async database failures reach the Express error middleware', async () => {
  const { call, dao } = harness();
  dao.findAll = async () => { throw new Error('simulated database failure'); };
  await assert.rejects(call('GET', '/lab6/todos'), /simulated database failure/);
});
