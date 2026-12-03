export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function request(path, options = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Please check your connection and try again.')
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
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
  registerCustomer: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  myBookings: () => request('/bookings/mine'),
  cancelBooking: (code) => request(`/bookings/${encodeURIComponent(code)}/cancel`, { method: 'PATCH' }),
  createPaymentOrder: (code) => request('/payments/order', { method: 'POST', body: JSON.stringify({ code }) }),
  verifyPayment: (body) => request('/payments/verify', { method: 'POST', body: JSON.stringify(body) }),
  admin: {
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
