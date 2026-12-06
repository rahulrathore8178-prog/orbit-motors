import mongoose from 'mongoose';
import {
  DEFAULT_SHIFT_START,
  SERVICEMAN_STATUS,
  SHIFT_STARTS,
  STAFF_ROLES,
} from '../../config/rider.js';
import { pointSchema } from './pointSchema.js';
import { shiftFor, shiftLabel } from '../utils/shifts.js';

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
    city: { type: String, trim: true },
    experienceYears: { type: Number, min: 0, max: 60 },

    phone: { type: String, required: true, unique: true }, // +91XXXXXXXXXX
    phoneVerifiedAt: Date,

    passwordHash: { type: String, select: false },
    passwordSet: { type: Boolean, default: false },

    status: { type: String, enum: Object.values(SERVICEMAN_STATUS), default: SERVICEMAN_STATUS.AVAILABLE, index: true },
    shiftStart: { type: Number, enum: SHIFT_STARTS, default: DEFAULT_SHIFT_START },
    // An approved change waiting for (or past) its effective date. Read it through shiftFor().
    nextShift: { start: { type: Number, enum: SHIFT_STARTS }, from: String },
    photo: { url: String, fileId: String },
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
        ret.photoUrl = ret.photo?.url ?? null;
        delete ret.photo;
        ret.shiftStart = shiftFor(doc);
        ret.shiftLabel = shiftLabel(ret.shiftStart);
        delete ret.nextShift;
        delete ret.sessions;
        delete ret.__v;
        return ret;
      },
    },
  }
);

servicemanSchema.index({ location: '2dsphere' });

// What the frontend shows: onJob | available | onleave
servicemanSchema.virtual('displayStatus').get(function displayStatus() {
  if (this.status === SERVICEMAN_STATUS.ONLEAVE) return 'onleave';
  return this.currentJob ? 'onJob' : 'available';
});

// Customers get name and photo only - never staffId or phone.
servicemanSchema.methods.toPublicProfile = function toPublicProfile() {
  return { id: this._id, name: this.name, photoUrl: this.photo?.url ?? null };
};

export const Serviceman = mongoose.model('Serviceman', servicemanSchema); 