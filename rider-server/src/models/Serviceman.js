import mongoose from 'mongoose';
import {
  LOCATION_STALE_MS,
  SERVICE_RADIUS_METERS,
  SERVICEMAN_STATUS,
  STAFF_ROLES,
} from '../config/constants.js';
import { pointSchema } from './pointSchema.js';

const { Schema } = mongoose;

const emergencyContactSchema = new Schema(
  {
    name: { type: String, trim: true, maxlength: 60 },
    phone: { type: String, required: true }, // +91XXXXXXXXXX - frontend just dials it
    relation: { type: String, trim: true, maxlength: 30 },
  },
  { _id: false }
);

// Filled only while status === 'onleave' so the frontend can show the reason without extra queries.
const currentLeaveSchema = new Schema(
  {
    leaveId: { type: Schema.Types.ObjectId, ref: 'Leave' },
    reason: String,
    startDate: Date,
    endDate: Date,
  },
  { _id: false }
);

// One entry per logged-in device (refresh token stored hashed).
const sessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    device: String,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const servicemanSchema = new Schema(
  {
    // Staff-only ID (OM-SM-1001). Never shown to customers.
    staffId: { type: String, required: true, unique: true, immutable: true },
    roleCode: { type: String, enum: Object.keys(STAFF_ROLES), default: 'SM', immutable: true },

    name: { type: String, required: true, trim: true, maxlength: 80 }, // what customers see
    username: { type: String, required: true, trim: true, minlength: 3, maxlength: 30 }, // NOT unique on purpose

    phone: { type: String, required: true, unique: true }, // +91XXXXXXXXXX
    phoneVerifiedAt: Date,

    passwordHash: { type: String, select: false },
    passwordSet: { type: Boolean, default: false },

    status: { type: String, enum: Object.values(SERVICEMAN_STATUS), default: SERVICEMAN_STATUS.INACTIVE, index: true },
    currentLeave: currentLeaveSchema,
    currentJob: { type: Schema.Types.ObjectId, ref: 'Job', default: null },

    emergencyContact: emergencyContactSchema, // optional

    // Latest known position only - no route history is stored.
    location: { type: pointSchema, default: undefined },
    locationUpdatedAt: Date,

    isSuspended: { type: Boolean, default: false }, // for admin use later
    sessions: { type: [sessionSchema], select: false, default: [] },
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    id: false,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.passwordHash;
        delete ret.sessions;
        delete ret.__v;
        return ret;
      },
    },
  }
);

servicemanSchema.index({ location: '2dsphere' });

// What the frontend shows: active-onJob | active-offJob | inactive | onleave
servicemanSchema.virtual('displayStatus').get(function displayStatus() {
  if (this.status === SERVICEMAN_STATUS.ONLEAVE) return 'onleave';
  if (this.status === SERVICEMAN_STATUS.INACTIVE) return 'inactive';
  return this.currentJob ? 'active-onJob' : 'active-offJob';
});

// Customers get name only - never staffId, username or phone.
servicemanSchema.methods.toPublicProfile = function toPublicProfile() {
  return { id: this._id, name: this.name };
};

// For the customer booking side: free servicemen within 5 km, sorted nearest first.
servicemanSchema.statics.findNearbyAvailable = function findNearbyAvailable({
  latitude,
  longitude,
  maxDistance = SERVICE_RADIUS_METERS,
}) {
  return this.find({
    status: SERVICEMAN_STATUS.ACTIVE,
    currentJob: null,
    isSuspended: false,
    locationUpdatedAt: { $gte: new Date(Date.now() - LOCATION_STALE_MS) },
    location: {
      $nearSphere: { $geometry: { type: 'Point', coordinates: [longitude, latitude] }, $maxDistance: maxDistance },
    },
  });
};

export const Serviceman = mongoose.model('Serviceman', servicemanSchema);
