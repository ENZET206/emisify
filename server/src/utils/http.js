// HTTP helpers shared by controllers, middleware and services.
// (Date/time helpers live in ./time.js.)

// Standard success envelope: { success: true, data }.
// Every controller answers through this function, so the response contract stays identical everywhere.
function ok(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

// Async Express route handler: forwards rejected promises to the error middleware.
function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Standard application error, rendered by middleware/error.js as { success: false, error: { code, message, details } }.
class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;

    Error.captureStackTrace?.(this, AppError);
  }
}

module.exports = {
  ok,
  asyncHandler,
  AppError,
};
