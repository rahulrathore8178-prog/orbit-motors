import { buildBookingView } from '../../../shared/views/bookingView.js'

// Customer-facing booking. Same serializer as admin; private fields are left out.
export const publicView = (b, job) => buildBookingView(b, job, 'customer')