# Backend changes (review + continuation)

Re-run `npm run db:setup` on an existing database: the schema upgrade is idempotent. Then `npm test` (needs `TEST_DATABASE_URL` pointing at a disposable DB whose name contains "test").

## Fixed
- `/products/abc`, `/orders/abc` returned 500 -> 404.
- Cancelling an order now restocks, releases the coupon, and a cancelled order can't be revived (status state machine; `confirmed` added).
- Duplicate order lines are merged before the stock check; prices/stock computed and locked server-side.
- Review moderation: UI sends `published`; backend now stores status strings and refreshes `average_rating`/`review_count`.
- Customer reviews now require a matching delivered order; the server no longer allows unverified reviews by default.
- KHQR verification accepts Bakong success codes returned as numbers or strings; admins can recheck pending KHQR orders without generating a new QR.
- KHQR payments are verified by a single database-locked server worker every 5 seconds for up to 10 minutes; `/orders/:id/status` lets the frontend follow DB-confirmed state.
- KHQR worker logs pending Bakong response codes per payment (without logging tokens or MD5 references); `/payments/khqr/check` includes the response code when still pending.
- Paid customer receipts open automatically after verification and can be printed or downloaded from order history.
- Shipments move the order (shipped/delivered); public tracking no longer leaks `order_id`.
- `javascript:` image URLs rejected; `q=%` no longer a wildcard; PUT product only changes the fields sent.
- Customers can no longer confirm their own payment (admin or `X-Webhook-Secret` only).
- `trust proxy`, DATABASE_SSL option, 100kb body limit, rate limiters, token revocation on password change / deactivation.
- `npm run db:seed` fixed.

## Added
`/discounts`, `/discounts/active`, `/discounts/apply`, `/notifications`, `/contact` (stores + optional Telegram), `/cms` + `POST /admin/cms`, `/audit-logs`, `/dashboard/stats`, `/admin/customers`, `PUT /auth/password`, forgot/reset password, admin 2FA (`ADMIN_2FA_REQUIRED`), public/admin reviews, promotions with min/max/usage limits, customer cancel.
- Admin system settings persist store contact details and enable/disable COD and KHQR; checkout and order creation enforce the configured payment methods.
- Admins can assign staff module permissions (dashboard, products, categories, orders, customers, reviews, promotions, CMS); API routes enforce them. Run `npm run db:setup` to add the `users.permissions` column.
- Contact-form submissions are sent to Telegram from the backend using `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`; no Telegram credentials are exposed in the frontend.
- New COD/KHQR orders are sent to Telegram, and a second notification is sent when KHQR payment is confirmed.

## Not done
Real email sending (mailer is a stub; set `EXPOSE_DEV_CODES=true` in dev only), real KHQR integration, image upload, refunds.
