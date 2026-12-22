export class AppError extends Error {
  constructor(status, message, code = 'REQUEST_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export const sendData = (res, data, status = 200) => res.status(status).json({ success: true, data });

/** Route ids must be positive integers that fit a BIGINT; anything else can't exist -> 404 (not a 500). */
export function parseId(value) {
  const s = String(value);
  if (!/^[1-9]\d{0,15}$/.test(s)) throw new AppError(404, 'រកមិនឃើញទិន្នន័យ', 'NOT_FOUND');
  return s;
}

/** Validate `:id`-style route params once per router, e.g. idParams(router, 'id', 'productId'). */
export function idParams(router, ...names) {
  for (const name of names) {
    router.param(name, (_req, _res, next, value) => {
      try {
        parseId(value);
        next();
      } catch (error) {
        next(error);
      }
    });
  }
}

/** Escape LIKE wildcards so user input is matched literally (use with ESCAPE '\'). */
export const likeEscape = (s) => String(s).replace(/[\\%_]/g, (m) => '\\' + m);
