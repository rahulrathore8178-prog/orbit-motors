import mongoose from 'mongoose'

export const ROLES = ['customer', 'admin']

const carSchema = new mongoose.Schema({
  nickname: { type: String, trim: true, maxlength: 30, default: '' },
  brandId: { type: String, required: true },
  modelId: { type: String, required: true },
  label: { type: String, required: true }, // e.g. "Hyundai Creta"
  category: { type: String, default: '' },
  plate: { type: String, required: true, uppercase: true, trim: true },
  isDefault: { type: Boolean, default: false },
})

const addressSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true, maxlength: 30 }, // Home, Office, or anything the customer types
  house: { type: String, required: true, trim: true, maxlength: 60 },
  building: { type: String, trim: true, maxlength: 80, default: '' },
  street: { type: String, required: true, trim: true, maxlength: 120 },
  landmark: { type: String, trim: true, maxlength: 80, default: '' },
  pincode: { type: String, required: true, match: /^[1-9]\d{5}$/ },
  city: { type: String, required: true, trim: true },
  location: { lat: Number, lng: Number, accuracy: Number },
  isDefault: { type: Boolean, default: false },
})

const upTo10 = [(v) => v.length <= 10, 'You can save up to 10 entries']

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Customers sign in ONLY with Google. email is the Google account's verified address,
    // googleId is Google's stable "sub" id. Admins have an email + password and no googleId.
    email: { type: String, lowercase: true, trim: true },
    googleId: { type: String, trim: true },
    // Contact number for riders and booking updates. Collected at sign-up, NOT verified,
    // and not unique (a family can share one number).
    phone: { type: String, trim: true },
    // Only admins have a password (argon2). Customers never do.
    passwordHash: { type: String },
    role: { type: String, enum: ROLES, default: 'customer' },
    // Bumped by "sign out everywhere"; every session token carries the value it was issued with.
    tokenVersion: { type: Number, default: 0 },
    lastService: { type: String, default: '' },
    // The customer's personal referral code. Filled in by services/wallet.js the first time it is needed.
    promoCode: { type: String, uppercase: true, trim: true },
    cars: { type: [carSchema], validate: upTo10 },
    addresses: { type: [addressSchema], validate: upTo10 },
  },
  { timestamps: true },
)

userSchema.index(
  { promoCode: 1 },
  { unique: true, partialFilterExpression: { promoCode: { $type: 'string' } } },
) 

// One account per Google account / email. Legacy phone-only accounts have neither, so they are ignored here.
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: 'string', $gt: '' } } },
)
userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } },
)
// (The old unique index on phone is gone; db.js runs syncIndexes(), which drops it on the next start.)

export const User = mongoose.model('User', userSchema)

const publicCar = (c) => ({
  id: String(c._id),
  nickname: c.nickname,
  brandId: c.brandId,
  modelId: c.modelId,
  label: c.label,
  category: c.category,
  plate: c.plate,
  isDefault: c.isDefault,
})

const publicAddress = (a) => ({
  id: String(a._id),
  label: a.label,
  house: a.house,
  building: a.building,
  street: a.street,
  landmark: a.landmark,
  pincode: a.pincode,
  city: a.city,
  location: a.location?.lat != null ? { lat: a.location.lat, lng: a.location.lng, accuracy: a.location.accuracy } : null,
  isDefault: a.isDefault,
})

export const publicUser = (u) => ({
  id: String(u._id),
  name: u.name,
  email: u.email ?? '',
  phone: u.phone ?? '',
  role: u.role,
  cars: (u.cars ?? []).map(publicCar),
  addresses: (u.addresses ?? []).map(publicAddress),
})