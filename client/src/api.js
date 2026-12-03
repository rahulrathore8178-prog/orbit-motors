export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

async function request(path, options = {}) {
  let res
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      credentials: 'include',
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please check your connection and try again.')
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const isAdminAuthCall = /^\/admin\/(login|register|me|logout)/.test(path)
    if (res.status === 401 && path.startsWith('/admin/') && !isAdminAuthCall) {
      window.dispatchEvent(new Event('admin:unauthorized'))
    }
    const detail = data?.details?.map((d) => d.message).join(', ')
    throw new ApiError(res.status, detail || data?.error || 'Something went wrong. Please try again.')
  }
  return data
}

export const api = {
  services: () => request('/services'),
  cars: () => request('/cars'),
  config: () => request('/config'),
  slots: (date, city) => request(`/slots?date=${date}&city=${encodeURIComponent(city)}`),
  createBooking: (body) => request('/bookings', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request('/auth/me'),
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  requestOtp: (phone) => request('/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone }) }),
  verifyOtp: (phone, code) => request('/auth/otp/verify', { method: 'POST', body: JSON.stringify({ phone, code }) }),
  registrationStatus: () => request('/auth/register/pending'),
  registerCustomer: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  brands: () => request('/vehicles/brands'),
  models: (brandId) => request(`/vehicles/brands/${encodeURIComponent(brandId)}/models`),
  renameCar: (id, nickname) =>
    request(`/auth/me/cars/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ nickname }) }),
  addCar: (body) => request('/auth/me/cars', { method: 'POST', body: JSON.stringify(body) }),
  addAddress: (body) => request('/auth/me/addresses', { method: 'POST', body: JSON.stringify(body) }),
  registerCustomer: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  myBookings: () => request('/bookings/mine'),
  cancelBooking: (code) => request(`/bookings/${encodeURIComponent(code)}/cancel`, { method: 'PATCH' }),
  createPaymentOrder: (code) => request('/payments/order', { method: 'POST', body: JSON.stringify({ code }) }),
  verifyPayment: (body) => request('/payments/verify', { method: 'POST', body: JSON.stringify(body) }),

  admin: {
    me: () => request('/admin/me'),
    login: (body) => request('/admin/login', { method: 'POST', body: JSON.stringify(body) }),
    register: (body) => request('/admin/register', { method: 'POST', body: JSON.stringify(body) }),
    logout: () => request('/admin/logout', { method: 'POST' }),
    stats: () => request('/admin/stats'),
    bookings: (params) => request(`/admin/bookings?${params}`),
    setStatus: (code, status) =>
      request(`/admin/bookings/${encodeURIComponent(code)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    services: () => request('/admin/services'),
    retryRefund: (code) => request(`/admin/bookings/${encodeURIComponent(code)}/refund`, { method: 'POST' }),
    servicemen: () => request('/admin/servicemen'),
    assignRider: (code, servicemanId) =>
      request(`/admin/bookings/${encodeURIComponent(code)}/assign`, { method: 'POST', body: JSON.stringify({ servicemanId }) }),
    updateService: (key, patch) =>
      request(`/admin/services/${encodeURIComponent(key)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  },
}
