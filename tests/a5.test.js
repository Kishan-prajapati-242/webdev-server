import test from 'node:test';
import assert from 'node:assert/strict';
import { registerLab5 } from '../Lab5/index.js';

const routes = [];
const app = Object.fromEntries(['get','post','put','delete'].map((method) => [method, (path, handle) => routes.push({ method, path, handle })]));
registerLab5(app);
const cookieSession = {};
async function call(method, uri, body = {}, session = cookieSession) {
  const url = new URL(uri, 'http://localhost:4000');
  const match = routes.find((r) => {
    if (r.method !== method.toLowerCase()) return false;
    const a = r.path.split('/').filter(Boolean), b = url.pathname.split('/').filter(Boolean);
    return a.length === b.length && a.every((p,i) => p.startsWith(':') || p === b[i]);
  });
  assert.ok(match, `No ${method} route ${uri}`);
  const parts = match.path.split('/').filter(Boolean), actual = url.pathname.split('/').filter(Boolean);
  const params = Object.fromEntries(parts.map((p,i) => p.startsWith(':') ? [p.slice(1), decodeURIComponent(actual[i])] : null).filter(Boolean));
  const response = { code: 200, data: null,
    status(code){this.code=code;return this}, json(data){this.data=data;return this},send(data){this.data=data;return this},
    sendStatus(code){this.code=code;this.data=String(code);return this} };
  await match.handle({params, query:Object.fromEntries(url.searchParams), body, session}, response);
  return response;
}
function eq(actual, expected){assert.deepEqual(actual.data, expected);}

test('Lab 5 welcome and arithmetic (path and query, including errors)',async()=>{
  eq(await call('GET','/lab5/welcome'),'Welcome to Lab 5');
  for(const [op,expected] of [['add','42'],['subtract','-18'],['multiply','360'],['divide','0.4']]){
    eq(await call('GET',`/lab5/${op}/12/30`),expected);
    eq(await call('GET',`/lab5/calculator?operation=${op}&a=12&b=30`),expected);
  }
  assert.equal((await call('GET','/lab5/divide/4/0')).code,400);
  assert.equal((await call('GET','/lab5/calculator?operation=nope&a=2&b=3')).code,400);
  assert.equal((await call('GET','/lab5/add/abc/2')).code,400);
});

test('Remote objects assignment and module',async()=>{
  const assignment=(await call('GET','/lab5/assignment')).data;
  assert.equal(assignment.title,'NodeJS Assignment');
  eq(await call('GET','/lab5/assignment/title'),'NodeJS Assignment');
  eq(await call('GET','/lab5/module/name'),'Introduction to Rocket Propulsion');
  assert.ok((await call('GET','/lab5/module')).data.course);
  assert.equal((await call('GET','/lab5/assignment/title/NewTitle')).data.title, 'NewTitle');
});

test('Remote assignment title, score, complete, module mutation',async()=>{
  assert.equal((await call('GET','/lab5/assignment/title/Study%20HTTP')).data.title,'Study HTTP');
  assert.equal((await call('GET','/lab5/assignment/score/99')).data.score,99);
  assert.equal((await call('GET','/lab5/assignment/completed/true')).data.completed,true);
  assert.equal((await call('GET','/lab5/module/name/Modern')).data.name,'Modern');
  assert.equal((await call('GET','/lab5/module/description/Changed')).data.description,'Changed');
});

test('Remote todos GET/filter/POST/PUT/DELETE/404',async()=>{
  const all=(await call('GET','/lab5/todos')).data;
  assert.ok(all.length>=3);
  assert.ok(all.every(t=>typeof t.id==='number'));
  const done=(await call('GET','/lab5/todos?completed=true')).data;
  assert.ok(done.length>0 && done.every(t=>t.completed));
  const todo=(await call('GET','/lab5/todos/1')).data;
  assert.equal(todo.id,1);
  assert.equal((await call('GET','/lab5/todos/2/completed/true')).data.completed,true);
  assert.equal((await call('GET','/lab5/todos/2/description/Updated')).data.description,'Updated');
  const created=(await call('POST','/lab5/todos',{title:'Test'})).data;
  assert.ok(created.id);
  assert.equal((await call('PUT',`/lab5/todos/${created.id}`,{title:'Edited'})).data.title,'Edited');
  assert.equal((await call('DELETE',`/lab5/todos/${created.id}`)).code,200);
  assert.equal((await call('DELETE',`/lab5/todos/${created.id}`)).code,404);
});

// Kambaz routes need MongoDB now; they are tested in kambaz.test.js.
