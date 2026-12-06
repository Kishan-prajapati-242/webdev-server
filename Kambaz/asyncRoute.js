// Express 4 does not forward rejected promises from async handlers, so pass them to next().
export const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
