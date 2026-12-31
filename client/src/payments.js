import { api } from './api'

export class PaymentCancelled extends Error {
  constructor() {
    super('Payment cancelled')
  }
}

let scriptPromise
const loadCheckout = () => {
  if (window.Razorpay) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = resolve
    script.onerror = () => {
      scriptPromise = null
      script.remove()
      reject(new Error('Could not load the payment window. Please check your connection and try again.'))
    }
    document.body.appendChild(script)
  })
  return scriptPromise
}

const isPaid = (booking) => booking?.paymentStatus === 'paid'

/**
 * Opens Razorpay Checkout for a booking and resolves with the server-verified booking.
 * If the window is closed, or verification can't reach us, the server is asked whether the money
 * actually arrived before anything is reported as unpaid.
 */
export async function payForBooking(code, useWallet = false) {
  const [order] = await Promise.all([api.createPaymentOrder(code, useWallet), loadCheckout()])
  if (order.paid) return order.booking // an earlier attempt had already succeeded

  return new Promise((resolve, reject) => {
    let failure = ''
    let settled = false
    const check = async (fallback) => {
      const booking = await api.syncPayment(code).catch(() => null)
      if (isPaid(booking)) resolve(booking)
      else reject(fallback)
    }
    const checkout = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'Orbit Motors',
      description: order.description,
      prefill: order.prefill,
      theme: { color: '#facc15' },
      // UPI first (Razorpay shows a scannable QR on desktop and opens the UPI app on phones), then everything else.
      config: {
        display: {
          blocks: {
            upi: { name: 'Pay with UPI', instruments: [{ method: 'upi' }] },
            other: { name: 'Cards, net banking & wallets', instruments: [{ method: 'card' }, { method: 'netbanking' }, { method: 'wallet' }] },
          },
          sequence: ['block.upi', 'block.other'],
          preferences: { show_default_blocks: true },
        },
      },
      retry: { enabled: true, max_count: 3 },
      handler: (response) => {
        settled = true
        api.verifyPayment({ code, ...response }).then(resolve, () =>
          check(new Error('Your payment is being confirmed. This page will update on its own, please do not pay again.')),
        )
      },
      modal: {
        confirm_close: true,
        ondismiss: () => !settled && check(failure ? new Error(failure) : new PaymentCancelled()),
      },
    })
    checkout.on('payment.failed', (r) => (failure = r?.error?.description || 'Payment failed. Please try again.'))
    checkout.open()
  })
}