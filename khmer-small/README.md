# Khmer Handmade

Khmer Handmade is a Vue 3 + Vite shopping frontend with an Express REST API and PostgreSQL database.

## Technology
- Frontend: Vue 3, Vue Router, Pinia, Vite, Axios
- Backend: Node.js 22+, Express 5, PostgreSQL (`pg`), JWT, bcryptjs, Zod
- Database schema: `backend/database/schema.sql`

## 1. Requirements
- Node.js 22 or newer
- PostgreSQL 14 or newer
- pgAdmin 4 (optional, for managing PostgreSQL visually)

## 2. Create the database
Create a PostgreSQL database named `khmer_handmade` in pgAdmin or psql.

## 3. Configure and start the backend (PowerShell)
```powershell
cd backend
Copy-Item .env.example .env
```
Edit `backend/.env` and set `DATABASE_URL` and a private `JWT_SECRET` (at least 32 characters).

```powershell
npm install
npm run db:setup
npm run db:seed
npm run admin:create -- "Khmer Handmade Admin" admin@example.com "ChangeThisPassword123!"
npm run dev
```

Health check: `http://localhost:8000/api/health`

## 4. Configure and start the frontend
Open a second terminal in the project root:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

The frontend `.env` should contain:
```env
VITE_USE_MOCK=false
VITE_API_URL=http://localhost:8000/api
```

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/products`, `GET /api/products/:id`, `GET /api/products/best-sellers`
- `GET /api/categories`
- `GET/POST/DELETE /api/cart` (signed-in customers)
- `POST /api/orders` (guest or signed-in checkout), `GET /api/orders/my-orders`
- `GET/POST/PUT/DELETE /api/addresses` (signed-in customers)
- `GET/POST/DELETE /api/wishlist` (signed-in customers)
- `GET /api/admin/dashboard/stats`, admin product/category/order/promotion management routes
- `GET /api/shipments/track/:trackingNumber`

All prices and stock used during checkout are re-read from PostgreSQL on the server. The server calculates the order total and reserves stock in a database transaction.

## Important limitations
- For real KHQR payments, set `BAKONG_ACCOUNT_ID`, `BAKONG_MERCHANT_NAME`, `BAKONG_ACCESS_TOKEN`, and `BAKONG_API_URL` in `backend/.env`. `BAKONG_ACCOUNT_ID` must be the registered receiver in `username@bank` format. Restart the backend after changing these values.
- Product image upload/storage, email verification, password reset, real delivery-provider integration, and automated tests still need implementation.
- Customer self-registration always creates a `customer`. Admin accounts must be created using `npm run admin:create`.
- Do not commit `.env` files or real credentials.
