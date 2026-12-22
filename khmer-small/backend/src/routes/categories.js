import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db.js';
import { requireAuth, requireSection } from '../middleware/auth.js';
import { AppError, asyncHandler, idParams, sendData } from '../utils/http.js';

const router = Router();
idParams(router, 'id');

const schema = z.object({
  category_name: z.string().trim().min(2).max(140),
  description: z.string().max(2000).optional().default(''),
  slug: z.string().trim().min(2).max(160).optional(),
});

// បង្កើត slug ដោយមិនឱ្យទទេពេលឈ្មោះជាភាសាខ្មែរ
const slugify = (s) => {
  const base = String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `cat-${Date.now().toString(36)}`;
};

// ធានាថា slug មិនជាន់គ្នាក្នុង DB
const makeUniqueSlug = async (baseSlug, excludeId = null) => {
  let slug = baseSlug || `cat-${Date.now().toString(36)}`;
  let counter = 1;
  while (true) {
    const sql = excludeId
      ? 'SELECT 1 FROM categories WHERE slug = $1 AND id <> $2'
      : 'SELECT 1 FROM categories WHERE slug = $1';
    const params = excludeId ? [slug, excludeId] : [slug];
    const check = await query(sql, params);
    if (!check.rowCount) return slug;
    slug = `${baseSlug}-${counter++}`;
  }
};

router.get('/', asyncHandler(async (_req, res) => {
  const r = await query(
    'SELECT id AS category_id, category_name, slug, description FROM categories WHERE is_active = TRUE ORDER BY category_name'
  );
  sendData(res, r.rows);
}));

router.post('/', requireAuth, requireSection('categories'), asyncHandler(async (req, res) => {
  const d = schema.parse(req.body);
  const dup = await query(
    'SELECT id FROM categories WHERE LOWER(category_name) = LOWER($1)',
    [d.category_name]
  );
  if (dup.rowCount) {
    throw new AppError(409, 'ឈ្មោះប្រភេទផលិតផលនេះមានរួចហើយ');
  }

  const slug = await makeUniqueSlug(slugify(d.slug || d.category_name));
  const r = await query(
    'INSERT INTO categories(category_name, slug, description) VALUES($1, $2, $3) RETURNING id AS category_id, category_name, slug, description',
    [d.category_name, slug, d.description]
  );
  sendData(res, r.rows[0], 201);
}));

router.put('/:id', requireAuth, requireSection('categories'), asyncHandler(async (req, res) => {
  const d = schema.partial().parse(req.body);
  const old = await query('SELECT * FROM categories WHERE id = $1', [req.params.id]);
  if (!old.rowCount) throw new AppError(404, 'រកមិនឃើញប្រភេទផលិតផល');

  const c = old.rows[0];
  const nextName = d.category_name ?? c.category_name;
  const rawSlug = d.slug ?? (d.category_name ? slugify(d.category_name) : c.slug);
  const nextSlug = await makeUniqueSlug(slugify(rawSlug), req.params.id);

  const r = await query(
    'UPDATE categories SET category_name = $1, slug = $2, description = $3 WHERE id = $4 RETURNING id AS category_id, category_name, slug, description',
    [nextName, nextSlug, d.description ?? c.description, req.params.id]
  );
  sendData(res, r.rows[0]);
}));

router.delete('/:id', requireAuth, requireSection('categories'), asyncHandler(async (req, res) => {
  const r = await query(
    'UPDATE categories SET is_active = FALSE WHERE id = $1 RETURNING id',
    [req.params.id]
  );
  if (!r.rowCount) throw new AppError(404, 'រកមិនឃើញប្រភេទផលិតផល');
  sendData(res, { deleted: true });
}));

export default router;