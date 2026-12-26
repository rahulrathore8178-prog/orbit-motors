import { API_BASE } from '../api'

const BASE = `${API_BASE}/api/rider`
const REFRESH_KEY = 'om_rider_refresh'

export class RiderApiError extends Error {
  constructor(status, message, data = null) {
    super(message)
    this.status = status
    this.data = data // the server's full JSON response, handy for console debugging
  }
}

// Access token lives in memory only; the refresh token survives reloads so riders stay signed in.
let accessToken = null
let refreshing = null
let onSessionExpired = () => { }

export const hasStoredSession = () => Boolean(localStorage.getItem(REFRESH_KEY))
export const setSessionExpiredHandler = (fn) => (onSessionExpired = fn)

export function storeTokens(tokens) {
  accessToken = tokens.accessToken
  localStorage.setItem(REFRESH_KEY, tokens.refreshToken)
}

export function clearTokens() {
  accessToken = null
  localStorage.removeItem(REFRESH_KEY)
}

async function refreshTokens() {
  const refreshToken = localStorage.getItem(REFRESH_KEY)
  if (!refreshToken) throw new RiderApiError(401, 'Please log in again.')
  refreshing ??= fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
    .then(async (res) => {
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new RiderApiError(res.status, body?.message || 'Session expired. Please log in again.', body)
      storeTokens(body.data.tokens)
    })
    .catch((err) => {
      if (err.status === 401) clearTokens()
      throw err
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function request(path, { method = 'GET', body, form, auth = true, retry = true } = {}) {
  // After a page reload the access token is gone; renew it up front instead of eating a 401 first.
  if (auth && !accessToken && hasStoredSession()) {
    try {
      await refreshTokens()
    } catch (err) {
      if (err.status === 401) onSessionExpired()
      throw err
    }
  }

  const headers = {}
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) })
  } catch {
    throw new RiderApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  if (res.status === 401 && auth && retry && hasStoredSession()) {
    try {
      await refreshTokens()
    } catch (err) {
      if (err.status === 401) onSessionExpired()
      throw err
    }
    return request(path, { method, body, form, auth, retry: false })
  }

  const payload = await res.json().catch(() => null)
  if (!res.ok) {
    const detail = payload?.details?.map((d) => d.message).join(', ')
    throw new RiderApiError(res.status, detail || payload?.message || 'Something went wrong. Please try again.', payload)
  }
  return payload.data
}

const post = (path, body, opts) => request(path, { method: 'POST', body, ...opts })

export const riderApi = {
  // ----- Auth: registration -----
  requestOtp: (phone, purpose) => post('/auth/otp/request', { phone, purpose }, { auth: false }),

  verifyRegistrationOtp: (phone, code) => post('/auth/otp/verify', { phone, code }, { auth: false }),

  register: (body) => post('/auth/register', body, { auth: false }),

  // ----- Auth: login -----
  login: (body) => post('/auth/login', body, { auth: false }),

  loginOtp: (phone, code) => post('/auth/login-otp', { phone, code }, { auth: false }),

  resetPassword: (body) => post('/auth/reset-password', body, { auth: false }),

  // ----- Auth: session and password -----
  setPassword: (password) => post('/auth/set-password', { password }),

  changePassword: (body) => post('/auth/change-password', body),

  logout: (refreshToken) => post('/auth/logout', { refreshToken }, { auth: false }),

  logoutAll: () => post('/auth/logout-all'),

  // ----- Profile -----
  me: () => request('/me'),

  updateMe: (body) => request('/me', { method: 'PATCH', body }),

  dashboard: () => request('/me/dashboard'),

  uploadProfilePhoto: (form) => request('/me/photo', { method: 'PUT', form }),

  removeProfilePhoto: () => request('/me/photo', { method: 'DELETE' }),

  shiftRequests: () => request('/me/shift-requests'),

  requestShift: (body) => post('/me/shift-requests', body),

  withdrawShiftRequest: (id) => request(`/me/shift-requests/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  setLocation: (latitude, longitude) => request('/me/location', { method: 'PATCH', body: { latitude, longitude } }),

  saveEmergencyContact: (body) => request('/me/emergency-contact', { method: 'PUT', body }),

  clearEmergencyContact: () => request('/me/emergency-contact', { method: 'DELETE' }),

  // ----- Leaves -----
  leaves: () => request('/leaves'),

  createLeave: (body) => post('/leaves', body),

  cancelLeave: (id) => request(`/leaves/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // ----- Jobs -----
  jobs: () => request('/jobs'),

  job: (id) => request(`/jobs/${encodeURIComponent(id)}`),

  uploadPhoto: (id, form) => post(`/jobs/${encodeURIComponent(id)}/photos`, undefined, { form }),

  startJob: (id) => post(`/jobs/${encodeURIComponent(id)}/start`),

  confirmCash: (id, received) => post(`/jobs/${encodeURIComponent(id)}/confirm-cash`, { received }),

  completeJob: (id, note) => post(`/jobs/${encodeURIComponent(id)}/complete`, note ? { note } : {}),

  // ----- Wallet -----
  wallet: () => request('/wallet').then((d) => d.wallet),

  requestWithdrawal: (amount) => post('/wallet/withdrawals', { amount }).then((d) => d.wallet),

  notifications: () => request('/notifications'),

  readNotification: (id) => post(`/notifications/${id}/read`),
  
  emergencyCancel: (id, reason) => post(`/jobs/${id}/emergency`, { reason }),
}