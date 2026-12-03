// Express 4 does not automatically forward rejected promises from async handlers.
const asyncRoute = (handler) => async (req, res, next) => {
  try { await handler(req, res); }
  catch (error) {
    if (error.status === 400) return res.status(400).json({ message: error.message });
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid todo fields' });
    }
    return next(error);
  }
};

function publicTodo(record) {
  const todo = typeof record.toObject === 'function' ? record.toObject() : record;
  return { ...todo, id: todo._id };
}

function readFields(body, create = false) {
  const fields = {};
  if (create || Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > 300) {
      throw Object.assign(new Error('Title must contain 1–300 characters'), { status: 400 });
    }
    fields.title = body.title.trim();
  }
  if (Object.hasOwn(body, 'description')) {
    if (typeof body.description !== 'string' || body.description.length > 2000) {
      throw Object.assign(new Error('Invalid description'), { status: 400 });
    }
    fields.description = body.description;
  }
  if (Object.hasOwn(body, 'completed')) {
    if (typeof body.completed !== 'boolean') {
      throw Object.assign(new Error('Completed must be true or false'), { status: 400 });
    }
    fields.completed = body.completed;
  }
  return fields;
}

export function registerLab6(app, dao, status) {
  app.get('/lab6/status', (_, res) => res.json(status()));

  const connected = (handler) => asyncRoute(async (req, res) => {
    if (!status().mongo) return res.status(503).json({ message: 'MongoDB is not connected' });
    await handler(req, res);
  });
  const missing = (res) => res.status(404).json({ message: 'Todo not found' });

  app.get('/lab6/todos', connected(async (req, res) => {
    const filter = {};
    if (req.query.completed !== undefined) {
      if (!['true', 'false'].includes(req.query.completed)) {
        return res.status(400).json({ message: 'completed must be true or false' });
      }
      filter.completed = req.query.completed === 'true';
    }
    res.json((await dao.findAll(filter)).map(publicTodo));
  }));
  app.get('/lab6/todos/:id', connected(async (req, res) => {
    const todo = await dao.findById(req.params.id);
    return todo ? res.json(publicTodo(todo)) : missing(res);
  }));
  app.post('/lab6/todos', connected(async (req, res) => {
    const todo = await dao.create(readFields(req.body ?? {}, true));
    res.status(201).json(publicTodo(todo));
  }));
  const update = connected(async (req, res) => {
    const fields = readFields(req.body ?? {});
    if (!Object.keys(fields).length) return res.status(400).json({ message: 'No todo fields to update' });
    const todo = await dao.update(req.params.id, fields);
    return todo ? res.json(publicTodo(todo)) : missing(res);
  });
  app.put('/lab6/todos/:id', update);
  app.patch('/lab6/todos/:id', update);
  app.delete('/lab6/todos/:id', connected(async (req, res) => {
    const todo = await dao.remove(req.params.id);
    return todo ? res.json(publicTodo(todo)) : missing(res);
  }));
}
