// ─────────────────────────────────────────────────────────────
// DUMMY DATA for the customer home page.
// Delete / replace this file when the real API is ready.
// NOTE: service `id`s and car `id`s should match your real catalog
// ids ('deep', 'creta', ...) so "Rebook" can pre-fill the booking.
// ─────────────────────────────────────────────────────────────

export const customer = {
    firstName: 'Vivek',
    tier: 'Gold',
    points: 1240,
    nextRewardAt: 1500,
    totalWashes: 14,
    saved: 2350,
}

export const lastService = {
    id: 'bk_1042',
    serviceId: 'deep',
    serviceName: 'Deep Cleaning',
    car: { id: 'creta', type: 'SUV', label: 'Hyundai Creta' },
    address: 'Sector 62, Noida',
    date: '2026-11-22',
    slotLabel: '10:00 AM',
    price: 1499,
    rating: 5,
    washer: 'Rohit S.',
    duration: '90 min',
}

// set to null to hide the "Upcoming" card
export const upcomingBooking = {
    id: 'bk_1051',
    serviceName: 'Foam Wash',
    dateLabel: 'Sat, 5 Dec',
    slotLabel: '9:00 AM',
    washer: 'Aman K.',
    address: 'Sector 62, Noida',
    status: 'Confirmed',
}

export const categories = ['All', 'Exterior', 'Interior', 'Premium']

export const services = [
    {
        id: 'deep',
        name: 'Deep Cleaning',
        category: 'Interior',
        icon: 'Sparkles',
        price: 1499,
        duration: '90 min',
        popular: true,
        desc: 'Top-to-bottom interior and exterior refresh with steam and shampoo.',
        features: ['Seat & carpet shampoo', 'Dashboard detailing', 'Foam exterior wash'],
    },
    {
        id: 'pressure',
        name: 'Premium Pressure Wash',
        category: 'Exterior',
        icon: 'Droplets',
        price: 999,
        duration: '60 min',
        popular: false,
        desc: 'High-pressure rinse that lifts grime from wheels, arches and underbody.',
        features: ['Underbody rinse', 'Alloy & tyre clean', 'Spot-free dry'],
    },
    {
        id: 'foam',
        name: 'Foam Wash',
        category: 'Exterior',
        icon: 'SprayCan',
        price: 599,
        duration: '40 min',
        popular: false,
        desc: 'Gentle snow-foam wash that is safe on paint and perfect every week.',
        features: ['pH-neutral snow foam', 'Microfibre dry', 'Window polish'],
    },
    {
        id: 'interior',
        name: 'Interior Detailing',
        category: 'Interior',
        icon: 'Armchair',
        price: 1299,
        duration: '75 min',
        popular: false,
        desc: 'Vacuum, steam and conditioning for a cabin that feels brand new.',
        features: ['Leather conditioning', 'Vent & console clean', 'Odour removal'],
    },
    {
        id: 'polish',
        name: 'Polish & Wax',
        category: 'Premium',
        icon: 'Gem',
        price: 1799,
        duration: '2 hrs',
        popular: true,
        desc: 'Machine polish with a protective carnauba wax for a mirror finish.',
        features: ['Swirl reduction', 'Carnauba wax layer', '4-week gloss guard'],
    },
    {
        id: 'ceramic',
        name: 'Ceramic Coating',
        category: 'Premium',
        icon: 'ShieldCheck',
        price: 6999,
        duration: '4 hrs',
        popular: false,
        desc: 'Long-lasting hydrophobic shield that keeps your car cleaner for longer.',
        features: ['9H hardness coat', 'UV & stain protection', '12-month warranty'],
    },
]

export const history = [
    { id: 'bk_1042', serviceId: 'deep', serviceName: 'Deep Cleaning', car: 'Hyundai Creta', date: '2026-11-22', price: 1499 },
    { id: 'bk_0987', serviceId: 'foam', serviceName: 'Foam Wash', car: 'Hyundai Creta', date: '2026-11-08', price: 599 },
    { id: 'bk_0931', serviceId: 'pressure', serviceName: 'Premium Pressure Wash', car: 'Hyundai Creta', date: '2026-10-19', price: 999 },
]

export const offers = [
    { id: 1, icon: 'Zap', title: '20% off Polish & Wax', desc: 'Give your paint the glow it deserves.', code: 'GLOSS20', expires: 'Valid till 15 Dec' },
    { id: 2, icon: 'Gift', title: 'Free interior spray', desc: 'Added free with any Deep Cleaning.', code: 'FRESHIE', expires: 'Valid till 31 Dec' },
    { id: 3, icon: 'Crown', title: 'Gold member: ₹150 off', desc: 'Your tier perk on every booking.', code: 'GOLD150', expires: 'Always on' },
]

export const tips = [
    { id: 1, icon: 'Sun', title: 'Wash in the shade', desc: 'Direct sun dries soap too fast and leaves water spots.' },
    { id: 2, icon: 'Droplets', title: 'Every 2 weeks', desc: 'A regular foam wash prevents dirt from bonding to paint.' },
    { id: 3, icon: 'Wind', title: 'Air out the cabin', desc: 'Open the doors for 10 minutes after a deep clean.' },
]

export const referral = {
    reward: '₹200',
    code: 'VIVEK200',
    text: 'Invite a friend. You both get ₹200 off your next wash.',
}

export const faqs = [
    { id: 1, q: 'How do I reschedule a booking?', a: 'Open My bookings, pick the booking and choose a new slot. Free up to 3 hours before.' },
    { id: 2, q: 'Do you need water and electricity at my place?', a: 'No. Our crew carries its own water tank and power backup, so you only need to share the parking spot.' },
    { id: 3, q: 'What if I am not happy with the wash?', a: 'Tell us within 24 hours and we will redo it for free. No questions asked.' },
    { id: 4, q: 'Which payment methods do you accept?', a: 'UPI, cards and cash on service. Online payments earn extra reward points.' },
]

export const supportChannels = [
    { id: 1, icon: 'Phone', title: 'Call us', desc: '9 AM – 8 PM, every day', href: 'tel:+910000000000', cta: '+91 00000 00000' },
    { id: 2, icon: 'MessageCircle', title: 'WhatsApp', desc: 'Replies in under 5 minutes', href: 'https://wa.me/910000000000', cta: 'Start a chat' },
    { id: 3, icon: 'Mail', title: 'Email', desc: 'For invoices and feedback', href: 'mailto:help@orbitmotors.example', cta: 'help@orbitmotors.example' },
]