// OTP is verified server-side from an ID token. Until Firebase phone auth is wired into this app,
// the backend's OTP_MODE=dev accepts "dev:<number>" (it refuses this in production).
// Swap this function for the Firebase flow (send SMS, confirm code, return the ID token) when ready.
export const OTP_DEV_MODE = true

export const idTokenFor = (phone) => `dev:${String(phone).replace(/\D/g, '').slice(-10)}`
