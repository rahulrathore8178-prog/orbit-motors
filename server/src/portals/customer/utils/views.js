import { PAYMENT_HOLD_MINUTES } from '../../../config/index.js'

export const publicView = (b) => ({
  code: b.code,
  carLabel: b.carLabel,
  serviceName: b.serviceName,
  duration: b.duration,
  city: b.city,
  date: b.date,
  slotLabel: b.slotLabel,
  address: b.address,
  customerName: b.customerName,
  price: b.price,
  fee: b.fee,
  total: b.total,
  status: b.status,
  paymentMethod: b.paymentMethod,
  paymentStatus: b.paymentStatus,
  servicemanName: b.servicemanName ?? null,
  jobStatus: b.jobStatus ?? null,
  payBy:
    b.paymentMethod === 'online' && b.paymentStatus === 'unpaid' && b.status === 'pending'
      ? new Date(new Date(b.createdAt).getTime() + PAYMENT_HOLD_MINUTES * 60_000).toISOString()
      : null,
  createdAt: b.createdAt,
})
