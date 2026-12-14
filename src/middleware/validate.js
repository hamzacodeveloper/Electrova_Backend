// Route-level body validation middleware.
// A validator is a pure function (body) => string[]. The first message is
// surfaced through the global error handler as a 400 response.

const ErrorResponse = require('../utils/errorResponse');

function validate(validatorFn) {
  return function validationMiddleware(req, res, next) {
    const errors = validatorFn(req.body || {}, req);
    if (Array.isArray(errors) && errors.length > 0) {
      return next(new ErrorResponse(errors[0], 400));
    }
    return next();
  };
}

module.exports = { validate };
