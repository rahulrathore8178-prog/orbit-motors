export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message)
    this.status = status
    this.data = data // the server's full JSON response, handy for console debugging
  }
}

// Production requests stay on the frontend origin and are proxied by Vercel,
// so auth cookies are first-party instead of third-party Render cookies.
export const API_BASE = (import.meta.env.DEV ? import.meta.env.VITE_API_URL || '' : '').replace(/\/+$/, '')

export function mediaUrl(path) {
  if (!path || typeof path !== 'string') return path
  if (path.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(path)) return path
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`
}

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
    throw new ApiError(res.status, detail || data?.error || 'Something went wrong. Please try again.', data)
  }
  return data
}

const json = (method, body) => ({ method, body: JSON.stringify(body) })

export const api = {
  // ----- Catalog (public) -----
  services: () => request('/services'),

  categories: () => request('/vehicles/categories'),
  searchCars: (q) => request(`/vehicles/search?q=${encodeURIComponent(q)}`),

  config: () => request('/config'),

  slots: (date, city, serviceId) =>
    request(`/slots?date=${date}&city=${encodeURIComponent(city)}${serviceId ? `&serviceId=${encodeURIComponent(serviceId)}` : ''}`),

  brands: () => request('/vehicles/brands'),

  models: (brandId) => request(`/vehicles/brands/${encodeURIComponent(brandId)}/models`),

  // ----- Customer auth -----
  me: () => request('/auth/me'),

  logout: () => request('/auth/logout', { method: 'POST' }),

  registrationStatus: () => request('/auth/register/pending'),

  registerCustomer: (body) => request('/auth/register', json('POST', body)),

  // ----- Customer profile -----
  renameCar: (id, nickname) => request(`/auth/me/cars/${encodeURIComponent(id)}`, json('PATCH', { nickname })),

  addCar: (body) => request('/auth/me/cars', json('POST', body)),

  addAddress: (body) => request('/auth/me/addresses', json('POST', body)),

  // ----- Bookings -----
  createBooking: (body) => request('/bookings', json('POST', body)),

  myBookings: () => request('/bookings/mine'),

  cancelBooking: (code) => request(`/bookings/${encodeURIComponent(code)}/cancel`, { method: 'PATCH' }),

  approveBooking: (code) => request(`/bookings/${encodeURIComponent(code)}/approve`, { method: 'POST' }),

  requestRework: (code, note) => request(`/bookings/${encodeURIComponent(code)}/rework`, json('POST', { note })),

  payCash: (code, useWallet = false) => request(`/bookings/${encodeURIComponent(code)}/pay-cash`, json('POST', { useWallet })),

  getWallet: () => request('/wallet'),

  applyPromo: (code, promoCode) => request('/wallet/promo', json('POST', { code, promoCode })),

  removePromo: (code) => request(`/wallet/promo/${encodeURIComponent(code)}`, { method: 'DELETE' }),

  // ----- Payments -----
  syncPayment: (code) => request('/payments/sync', json('POST', { code })),

  createPaymentOrder: (code, useWallet = false) => request('/payments/order', json('POST', { code, useWallet })),

  verifyPayment: (body) => request('/payments/verify', json('POST', body)),

  // ----- Admin -----
  admin: {
    // auth
    me: () => request('/admin/me'),

    login: (body) => request('/admin/login', json('POST', body)),

    register: (body) => request('/admin/register', json('POST', body)),

    logout: () => request('/admin/logout', { method: 'POST' }),

    // dashboard
    stats: () => request('/admin/stats'),

    bookingSettings: () => request('/admin/settings/booking'),

    updateBookingSettings: (body) => request('/admin/settings/booking', json('PATCH', body)),

    // slot timings
    slots: (city, date = '') => request(`/admin/slots?city=${encodeURIComponent(city)}&date=${date}`),

    saveSlotRule: (body) => request('/admin/slots/rule', json('PUT', body)),

    resetSlotRules: (city, date = '') => request(`/admin/slots/rules?city=${encodeURIComponent(city)}&date=${date}`, { method: 'DELETE' }),

    copySlotRules: (body) => request('/admin/slots/copy', json('POST', body)),

    addSlot: (body) => request('/admin/slots', json('POST', body)),

    removeSlot: (key) => request(`/admin/slots/${encodeURIComponent(key)}`, { method: 'DELETE' }),

    // bookings
    bookings: (params) => request(`/admin/bookings?${params}`),

    setStatus: (code, status) => request(`/admin/bookings/${encodeURIComponent(code)}/status`, json('PATCH', { status })),

    retryRefund: (code) => request(`/admin/bookings/${encodeURIComponent(code)}/refund`, { method: 'POST' }),

    forceComplete: (code, reason) => request(`/admin/bookings/${encodeURIComponent(code)}/force-complete`, json('POST', { reason })),

    assignRider: (code, servicemanId) => request(`/admin/bookings/${encodeURIComponent(code)}/assign`, json('POST', { servicemanId })),

    // company numbers, partners
    analytics: () => request('/admin/analytics'),

    riders: () => request('/admin/riders'),

    rider: (id) => request(`/admin/riders/${encodeURIComponent(id)}`),

    suspendRider: (id, suspended) => request(`/admin/riders/${encodeURIComponent(id)}/suspend`, json('PATCH', { suspended })),

    work: () => request('/admin/work'),

    leaves: () => request('/admin/leaves'),

    cancelLeave: (id) => request(`/admin/leaves/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    // riders
    bookingRiders: (code) => request(`/admin/bookings/${encodeURIComponent(code)}/riders`),

    shiftRequests: () => request('/admin/shift-requests'),

    decideShift: (id, body) => request(`/admin/shift-requests/${encodeURIComponent(id)}`, json('PATCH', body)),

    categories: () => request('/admin/catalog/categories'),
    addCategory: (body) => request('/admin/catalog/categories', json('POST', body)),
    updateCategory: (key, patch) => request(`/admin/catalog/categories/${key}`, json('PATCH', patch)),
    removeCategory: (key) => request(`/admin/catalog/categories/${key}`, { method: 'DELETE' }),
    cars: (params) => request(`/admin/catalog/cars?${params}`),
    addCar: (body) => request('/admin/catalog/cars', json('POST', body)),
    updateCar: (id, patch) => request(`/admin/catalog/cars/${id}`, json('PATCH', patch)),
    moveCars: (ids, category) => request('/admin/catalog/cars/move', json('POST', { ids, category })),
    removeCar: (id) => request(`/admin/catalog/cars/${id}`, { method: 'DELETE' }),

    // services
    services: () => request('/admin/services'),

    updateService: (key, patch) => request(`/admin/services/${encodeURIComponent(key)}`, json('PATCH', patch)),

    withdrawals: () => request('/admin/withdrawals'),

    decideWithdrawal: (id, body) => request(`/admin/withdrawals/${encodeURIComponent(id)}`, json('PATCH', body)),

    services: () => request('/admin/services'),

    addService: (body) => request('/admin/services', json('POST', body)),

    updateService: (key, patch) => request(`/admin/services/${encodeURIComponent(key)}`, json('PATCH', patch)),

    removeService: (key) => request(`/admin/services/${encodeURIComponent(key)}`, { method: 'DELETE' }),

    adminNotifications: {
      list: () => request('/admin/notifications'),
      read: (id) => request(`/admin/notifications/${id}/read`, { method: 'POST' }),
    },
  },
}