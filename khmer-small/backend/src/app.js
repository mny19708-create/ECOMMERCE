import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env, clientOrigins } from './config/env.js';
import authRoutes from './routes/auth.js';
import twoFactorRoutes from './routes/twofactor.js';
import productRoutes from './routes/products.js';
import categoryRoutes from './routes/categories.js';
import cartRoutes from './routes/cart.js';
import orderRoutes from './routes/orders.js';
import addressRoutes from './routes/addresses.js';
import wishlistRoutes from './routes/wishlist.js';
import paymentRoutes from './routes/payments.js';
import shipmentRoutes from './routes/shipments.js';
import notificationRoutes from './routes/notifications.js';
import reviewRoutes from './routes/reviews.js';
import discountRoutes from './routes/discounts.js';
import systemRoutes from './routes/system.js';
import adminRoutes from './routes/admin.js';
import { globalLimiter, authLimiter } from './middleware/limiters.js';
import { notFound, errorHandler } from './middleware/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// backend/src/app.js -> khmer-small/dist is ../../dist
const distDir = path.resolve(__dirname, '../../dist');

const app = express();
app.disable('x-powered-by');
// Behind a reverse proxy (Render, Railway, Nginx ...) set TRUST_PROXY=1 so rate limits use the real client IP.
app.set('trust proxy', env.TRUST_PROXY);
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: clientOrigins, credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', globalLimiter);

app.get('/api/health', (_req, res) =>
  res.json({ success: true, message: 'Khmer Handmade API is running', database: 'PostgreSQL' })
);

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/admin/2fa', authLimiter, twoFactorRoutes); // before /api/admin: it is how an admin completes 2FA
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/shipments', shipmentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', reviewRoutes);
app.use('/api', discountRoutes);
app.use('/api', systemRoutes);

// Serve built Vue frontend when dist/ exists (single-service Render deploy)
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);
export default app;
