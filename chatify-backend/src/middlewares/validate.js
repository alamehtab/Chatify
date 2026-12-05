const { ZodError } = require('zod');
const AppError = require('../utils/AppError');

// validate({ body, query, params }) parses and replaces each part of the request with the cleaned values.
module.exports = (schemas) => (req, res, next) => {
  try {
    for (const key of ['params', 'query', 'body']) {
      if (schemas[key]) req[key] = schemas[key].parse(req[key] || {});
    }
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      const errors = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(new AppError(400, 'Validation failed', errors));
    }
    next(err);
  }
};
