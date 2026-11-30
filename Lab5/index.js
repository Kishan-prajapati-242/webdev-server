const numeric = (value) => value !== '' && value !== undefined && Number.isFinite(Number(value));
const calculate = (operation, a, b) => {
  if (!numeric(a) || !numeric(b)) return { error: 'a and b must be numbers' };
  const x = Number(a), y = Number(b);
  if (operation === 'divide' && y === 0) return { error: 'Cannot divide by zero' };
  const operations = { add: () => x + y, subtract: () => x - y,
    multiply: () => x * y, divide: () => x / y };
  if (!operations[operation]) return { error: 'Invalid operation' };
  return { result: operations[operation]() };
};

let assignment = { id: 1, title: 'NodeJS Assignment', description: 'Create a NodeJS server with ExpressJS', due: '2026-11-29', completed: false, score: 0 };
let module = { id: 'M101', name: 'Introduction to Rocket Propulsion', description: 'A chapter on propulsion', course: 'RS101' };
let todos = [
  { id: 1, title: 'Learn NodeJS', description: 'Read the Express chapter', completed: true, status: 'COMPLETED' },
  { id: 2, title: 'Create Lab 5', description: 'Implement HTTP endpoints', completed: false, status: 'NOT COMPLETED' },
  { id: 3, title: 'Deploy to Render', description: 'Set env variables', completed: false, status: 'NOT COMPLETED' },
  { id: 4, title: 'Connect Next.js', description: 'Use server APIs', completed: true, status: 'COMPLETED' },
];
const updateTodo = (todo, changes) => ({ ...todo, ...changes });

export function registerLab5(app) {
  app.get('/lab5/welcome', (_, res) => res.send('Welcome to Lab 5'));
  for (const operation of ['add', 'subtract', 'multiply', 'divide']) {
    app.get(`/lab5/${operation}/:a/:b`, (req, res) => {
      const { result, error } = calculate(operation, req.params.a, req.params.b);
      if (error) return res.status(400).send(error);
      return res.send(String(result));
    });
  }
  app.get('/lab5/calculator', (req, res) => {
    const { result, error } = calculate(req.query.operation, req.query.a, req.query.b);
    if (error) return res.status(400).send(error);
    return res.send(String(result));
  });
  app.get('/lab5/assignment', (_, res) => res.json(assignment));
  app.get('/lab5/assignment/title', (_, res) => res.json(assignment.title));
  app.get('/lab5/assignment/title/:newTitle', (req, res) => {
    assignment.title = req.params.newTitle;
    return res.json(assignment);
  });
  app.get('/lab5/assignment/score/:score', (req, res) => {
    const score = Number(req.params.score);
    if (!Number.isFinite(score)) return res.status(400).json({ message: 'Invalid score' });
    assignment.score = score;
    return res.json(assignment);
  });
  app.get('/lab5/assignment/completed/:completed', (req, res) => {
    assignment.completed = req.params.completed === 'true';
    return res.json(assignment);
  });
  app.put('/lab5/assignment', (req, res) => { assignment = { ...assignment, ...req.body }; return res.json(assignment); });
  app.get('/lab5/module', (_, res) => res.json(module));
  app.get('/lab5/module/name', (_, res) => res.json(module.name));
  app.get('/lab5/module/name/:name', (req, res) => { module.name = req.params.name; return res.json(module); });
  app.get('/lab5/module/description/:description', (req, res) => { module.description = req.params.description; return res.json(module); });

  app.get('/lab5/todos', (req, res) => {
    const filtered = req.query.completed === undefined ? todos :
      todos.filter((todo) => todo.completed === (req.query.completed === 'true'));
    return res.json(filtered);
  });
  app.get('/lab5/todos/:id', (req, res) => {
    const item = todos.find((todo) => todo.id === Number(req.params.id));
    return item ? res.json(item) : res.status(404).json({ message: 'Todo not found' });
  });
  app.get('/lab5/todos/:id/delete', (req, res) => {
    const id = Number(req.params.id);
    if (!todos.some((todo) => todo.id === id)) return res.status(404).json({ message: 'Todo not found' });
    todos = todos.filter((todo) => todo.id !== id);
    return res.json(todos);
  });
  app.get('/lab5/todos/:id/completed/:completed', (req, res) => {
    const todo = todos.find((todo) => todo.id === Number(req.params.id));
    if (!todo) return res.status(404).json({ message: 'Todo not found' });
    todo.completed = req.params.completed === 'true';
    todo.status = todo.completed ? 'COMPLETED' : 'NOT COMPLETED';
    return res.json(todo);
  });
  app.get('/lab5/todos/:id/description/:description', (req, res) => {
    const todo = todos.find((todo) => todo.id === Number(req.params.id));
    if (!todo) return res.status(404).json({ message: 'Todo not found' });
    todo.description = req.params.description;
    return res.json(todo);
  });
  app.post('/lab5/todos', (req, res) => {
    if (!String(req.body.title || '').trim()) return res.status(400).json({ message: 'Title required' });
    const item = { id: todos.reduce((max, todo) => Math.max(max, todo.id), 0) + 1,
      title: String(req.body.title), description: String(req.body.description || ''),
      completed: Boolean(req.body.completed), status: req.body.completed ? 'COMPLETED' : 'NOT COMPLETED' };
    todos.push(item);
    return res.status(201).json(item);
  });
  app.put('/lab5/todos/:id', (req, res) => {
    const index = todos.findIndex((todo) => todo.id === Number(req.params.id));
    if (index < 0) return res.status(404).json({ message: 'Todo not found' });
    todos[index] = updateTodo(todos[index], req.body);
    return res.json(todos[index]);
  });
  app.delete('/lab5/todos/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!todos.some((todo) => todo.id === id)) return res.status(404).json({ message: 'Todo not found' });
    todos = todos.filter((todo) => todo.id !== id);
    return res.sendStatus(200);
  });
}
