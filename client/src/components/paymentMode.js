// How a service was paid. The server records it (UPI, card, net banking, wallet, cash...) once the payment is confirmed,
// and customer, rider and admin all read the same two fields: `paymentMode` and `paymentDetail`.
export const MODE_LABEL = {
    upi: 'UPI',
    credit_card: 'Credit card',
    debit_card: 'Debit card',
    card: 'Card',
    netbanking: 'Net banking',
    wallet: 'Wallet',
    emi: 'EMI',
    paylater: 'Pay later',
    cash: 'Cash',
    online: 'Online',
    orbit_wallet: 'Orbit wallet',
}

export const modeLabel = (x) => MODE_LABEL[x?.paymentMode] ?? ''

/** "Paid via UPI · name@okaxis", "Paid via Cash", or just "Paid" when the mode is unknown (older services). */
export function paidLine(x, { detail = true } = {}) {
    const mode = modeLabel(x)
    if (!mode) return 'Paid'
    if (x.paymentMode === 'orbit_wallet') return `Paid via ${mode}`
    const extra = detail && x.paymentDetail && x.paymentMode !== 'cash' ? ` · ${x.paymentDetail}` : ''
    const wallet = x.walletAmount ? ` + ₹${x.walletAmount} Orbit wallet` : ''
    return `Paid via ${mode}${extra}${wallet}`
}