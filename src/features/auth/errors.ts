/** Thrown when there is no signed in user. Callers redirect to /signin. */
export class NotAuthenticatedError extends Error {
  constructor(message = 'Not signed in') {
    super(message);
    this.name = 'NotAuthenticatedError';
  }
}

/**
 * Thrown when a signed in user asks for something outside their org or above
 * their role. The message is deliberately identical in both cases so a probe
 * cannot use it to tell "org exists but is not yours" from "no such org".
 */
export class ForbiddenError extends Error {
  constructor(message = 'Not permitted') {
    super(message);
    this.name = 'ForbiddenError';
  }
}
