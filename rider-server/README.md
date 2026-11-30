# Orbit Motors - Serviceman Portal (backend)

## Run
```bash
cp .env.example .env      # fill MONGODB_URI (+ username/password if not inside the URI) and the two JWT secrets
npm install
npm run dev
```
Base URL: `http://localhost:5000/api/v1/serviceman`

## Endpoints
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
| PATCH | /me/status | yes | `{status: "active"|"inactive"}` |
| PATCH | /me/location | yes | `{latitude, longitude}` latest position only |
| PUT / DELETE | /me/emergency-contact | yes | `{phone, name?, relation?}` / remove |
| POST / GET | /leaves | yes | `{startDate, endDate, reason}` (future only) / list |
| DELETE | /leaves/:leaveId | yes | cancel scheduled/ongoing leave |
| GET | /jobs, /jobs/:jobId | yes | assigned jobs (+ photoChecklist) |
| POST | /jobs/:jobId/photos | yes | multipart: `photo`, `phase` (before/after), `side` (front/back/left/right) |
| POST | /jobs/:jobId/start | yes | needs 4 before photos |
| POST | /jobs/:jobId/complete | yes | needs 4 after photos, notifies customer |

## Dev OTP (no Firebase yet)
With `OTP_MODE=dev` send `idToken` as `dev:9876543210`.

## Test the photo flow
Register, tap active (`PATCH /me/status`), then `npm run seed:job -- OM-SM-1001`.
