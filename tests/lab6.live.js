// Run explicitly against the new chapter-6 server, never the A5 server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base = (process.env.LAB6_TEST_URL || 'http://localhost:4000').replace(/\/+$/, '');
const origin = process.env.LAB6_TEST_ORIGIN;
async function request(path, method = 'GET', body) {
  const res = await fetch(`${base}${path}`, {
    method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(origin ? { Origin: origin } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(120000),
  });
  if (origin) assert.equal(res.headers.get('access-control-allow-origin'), origin);
  const data = await res.json();
  return { code: res.status, data };
}

test('real Mongo-backed todo HTTP CRUD and cleanup', { timeout: 240000 }, async () => {
  const status = await request('/lab6/status');
  assert.equal(status.code, 200); assert.equal(status.data.mongo, true); assert.equal(status.data.configured, true);
  const title = `kambaz-lab6-local-test-${randomUUID()}`;
  let id;
  try {
    const created = await request('/lab6/todos', 'POST', { title, completed: false });
    assert.equal(created.code, 201); id = created.data._id; assert.ok(id);
    assert.equal((await request(`/lab6/todos/${id}`)).data.title, title);
    assert.ok((await request('/lab6/todos')).data.some(t => t._id === id));
    const updated = await request(`/lab6/todos/${id}`, 'PUT', { title: `${title}-updated`, completed: true });
    assert.equal(updated.data.completed, true);
    const done = await request('/lab6/todos?completed=true');
    assert.ok(done.data.every(t => t.completed === true));
    assert.ok(done.data.some(t => t._id === id && t.title === `${title}-updated`));
    assert.equal((await request(`/lab6/todos/${id}`, 'DELETE')).code, 200);
    assert.equal((await request(`/lab6/todos/${id}`)).code, 404);
    assert.ok(!(await request('/lab6/todos')).data.some(t => t._id === id));
    id = undefined;
  } finally {
    if (id) await request(`/lab6/todos/${id}`, 'DELETE');
  }
});
