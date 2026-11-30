import { api } from './api'

export class PaymentCancelled extends Error {
  constructor() {
    super('Payment cancelled')
  }
}

let scriptPromise
const loadCheckout = () => {
  scriptPromise ??= new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve()
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = resolve
    script.onerror = () => {
      scriptPromise = null
      reject(new Error('Could not load the payment window. Please check your connection and try again.'))
    }
    document.body.appendChild(script)
  })
  return scriptPromise
}

/** Opens Razorpay Checkout for a booking and resolves with the server-verified booking. */
export async function payForBooking(code) {
  const [order] = await Promise.all([api.createPaymentOrder(code), loadCheckout()])

  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'Orbit Motors',
      description: order.description,
      prefill: order.prefill,
      theme: { color: '#facc15' },
      handler: (response) => api.verifyPayment({ code, ...response }).then(resolve, reject),
      modal: { ondismiss: () => reject(new PaymentCancelled()) },
    })
    checkout.open()
  })
}
