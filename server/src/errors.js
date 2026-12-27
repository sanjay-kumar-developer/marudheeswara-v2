/**
 * errors.js — uniform API error envelope:
 *   { error: { code: string, message: string, details?: object } }
 */

export function apiError(res, status, code, message, details) {
  const error = { code, message }
  if (details !== undefined) error.details = details
  return res.status(status).json({ error })
}

/** Flatten a ZodError into a small, stable details object. */
export function zodDetails(zodError) {
  return {
    issues: zodError.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  }
}
