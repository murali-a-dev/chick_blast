export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message)
    this.statusCode = statusCode
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500
  const message = err.message || 'Internal Server Error'

  if (statusCode >= 500) {
    console.error(`[API Error] ${statusCode}:`, err)
  }

  res.status(statusCode).json({
    success: false,
    error: message,
    message,
  })
}
