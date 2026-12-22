import { ZodError } from 'zod';
import { AppError } from '../utils/http.js';

// Map Zod field paths → Khmer field names for readable error messages
const FIELD_NAMES = {
  'shipping_info.name': 'ឈ្មោះពេញ',
  'shipping_info.phone': 'លេខទូរស័ព្ទ',
  'shipping_info.address': 'អាសយដ្ឋាន',
  'items': 'ទំនិញ',
  'payment_method': 'វិធីទូទាត់',
  'guest_email': 'អ៊ីមែល',
};

function zodMessage(issue) {
  const field = issue.path.join('.');
  const label = FIELD_NAMES[field] || field;
  if (issue.code === 'too_small') {
    if (issue.type === 'string') return `${label} ត្រូវតែមានយ៉ាងតិច ${issue.minimum} អក្សរ`;
    if (issue.type === 'array')  return `${label} ត្រូវតែមានយ៉ាងតិច ${issue.minimum} មុខ`;
  }
  if (issue.code === 'too_big') return `${label} វែងពេក`;
  if (issue.code === 'invalid_type' && issue.received === 'undefined') return `${label} មិនអាចទទេបាន`;
  if (issue.code === 'invalid_string' && issue.validation === 'email') return `${label} មិនត្រឹមត្រូវ`;
  return issue.message;
}

export function notFound(req, _res, next) {
  next(new AppError(404, `រកមិនឃើញ API: ${req.method} ${req.originalUrl}`, 'NOT_FOUND'));
}

export function errorHandler(error, _req, res, _next) {
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return res.status(400).json({
      success: false,
      message: zodMessage(first),
      errors: error.issues.map((i) => ({ field: i.path.join('.'), message: zodMessage(i) }))
    });
  }
  // body-parser errors
  if (error.type === 'entity.parse.failed') return res.status(400).json({ success: false, message: 'JSON មិនត្រឹមត្រូវ', code: 'BAD_JSON' });
  if (error.type === 'entity.too.large') return res.status(413).json({ success: false, message: 'ទិន្នន័យធំពេក', code: 'TOO_LARGE' });
  // PostgreSQL error classes
  switch (error.code) {
    case '23505': return res.status(409).json({ success: false, message: 'ទិន្នន័យនេះមានរួចហើយ', code: 'DUPLICATE' });
    case '23503': return res.status(400).json({ success: false, message: 'ទិន្នន័យពាក់ព័ន្ធមិនត្រឹមត្រូវ', code: 'INVALID_REFERENCE' });
    case '23514': // CHECK violation (e.g. stock would go negative)
    case '22P02': // malformed input
    case '22003': // numeric out of range
      return res.status(400).json({ success: false, message: 'ទិន្នន័យមិនត្រឹមត្រូវ', code: 'INVALID_DATA' });
    default:
  }
  const status = error instanceof AppError ? error.status : 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ success: false, message: status >= 500 ? 'មានបញ្ហាក្នុង Server' : error.message, code: error.code || 'INTERNAL_ERROR' });
}
