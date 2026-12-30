# Orbit Motors - API server

One Express + MongoDB server for all three apps: the customer site, the admin panel and the rider (serviceman) app.

## Run
```bash
cp .env.example .env      # set MONGODB_URI (local, or Atlas) and JWT secrets
npm install
npm run db                # optional: embedded local MongoDB
npm run seed              # service catalog (also seeded on first start)
npm run create-admin      # needs ADMIN_EMAIL / ADMIN_PASSWORD in .env
npm run dev               # http://localhost:4000
```
The client dev server (`client/`) proxies `/api` and `/uploads` to this server.
The server always stores application data in the MongoDB database named `orbit-motors`, even when `MONGODB_URI` omits a database name.

## Google customer sign-in
The OAuth callback is generated from the public host and protocol used to start sign-in. Add every frontend origin (including deployed domains) to `CLIENT_ORIGIN`; each one must also have `/api/auth/google/callback` registered as an authorized redirect URI in Google Cloud. To use one fixed callback instead, set `GOOGLE_CALLBACK_URL` on the server.

## Layout
```
src/
  server.js, app.js, db.js        boot, mounts the three portals, database connection
  config/
    index.js                      all environment settings + booking constants
    rider.js                      rider constants (job/leave statuses, staff roles)
  shared/                         used by more than one portal
    models/                       every MongoDB collection (User, Booking, Service, Car, Serviceman, Job, Leave, ...)
    middleware/auth.js            cookie session for customers and admin
    services/payments.js          payment hold / refund rules
    utils/                        http errors, time zone helpers, Razorpay client
    catalog.js                    service + car catalog seed
  portals/
    customer/  routes/ (auth, catalog, bookings, payments), utils/views.js      /api/...
    admin/     routes.js                                                          /api/admin
    rider/     routes/ controllers/ services/ validators/ middleware/ utils/ events/   /api/rider
  scripts/                        seed, create-admin, dev-db, seed-job
```
Adding something? Put it in the portal that owns the URL; if two portals need it, it goes in `shared/`.

## How the portals connect
- Admin assigns a rider on the Bookings tab (`POST /api/admin/bookings/:code/assign`). This creates a rider job with the booking code (`portals/rider/services/dispatchService.js`).
- Starting a job marks the booking `inProgress`; completing it sets the booking to `completed` (doorstep payments become `paid`) (`bookingSyncService.js`).
- Cancelling a booking cancels its job until work starts; after that the cancel is refused.

## Rider API (`/api/rider`, bearer token, responses `{ success, message, data }`)
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | /auth/register | - | `{name, username, idToken}` -> creates account, returns staffId + tokens |
| POST | /auth/set-password | yes | `{password}` first-time password |
| POST | /auth/login | - | `{staffId, password}` |
| POST | /auth/login-otp | - | `{idToken}` |
| POST | /auth/refresh | - | `{refreshToken}` (rotates) |
| POST | /auth/logout | - | `{refreshToken}` this device |
| POST | /auth/logout-all | yes | every device |
| POST | /auth/change-password | yes | `{currentPassword, newPassword}` |
| POST | /auth/reset-password | - | `{idToken, newPassword}` forgot password via OTP |
| GET | /me | yes | profile + displayStatus + leave info |
| PATCH | /me | yes | `{name?, username?}` |
| PATCH | /me/status | yes | `{status: "active"\|"inactive"}` |
| PATCH | /me/location | yes | `{latitude, longitude}` latest position only |
| PUT / DELETE | /me/emergency-contact | yes | `{phone, name?, relation?}` / remove |
| POST / GET | /leaves | yes | `{startDate, endDate, reason}` (future only) / list |
| DELETE | /leaves/:leaveId | yes | cancel scheduled/ongoing leave |
| GET | /jobs, /jobs/:jobId | yes | assigned jobs (+ photoChecklist) |
| POST | /jobs/:jobId/photos | yes | multipart: `photo`, `phase` (before/after), `side` (front/back/left/right) |
| POST | /jobs/:jobId/start | yes | needs 4 before photos |
| POST | /jobs/:jobId/complete | yes | needs 4 after photos, notifies customer |

### Dev OTP (no Firebase yet)
With `OTP_MODE=dev` send `idToken` as `dev:9876543210`. It is refused when `NODE_ENV=production`.

### Try the photo flow without a booking
Register a rider, tap active (`PATCH /me/status`), then `npm run seed:job -- OM-SM-1001`.
