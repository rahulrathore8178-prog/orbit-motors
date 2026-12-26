import mongoose from 'mongoose';
import { JOB_STATUS, PHOTO_PHASE, VEHICLE_SIDES } from '../../config/rider.js';
import { pointSchema } from './pointSchema.js';

const { Schema } = mongoose;

// Evidence photo. Re-uploading a side never deletes the old one - it is marked superseded.
const photoSchema = new Schema({
  phase: { type: String, enum: Object.values(PHOTO_PHASE), required: true },
  side: { type: String, enum: VEHICLE_SIDES, required: true },
  url: { type: String, required: true },
  fileId: { type: String, required: true }, // provider's id (Drive file id / local path)
  mimeType: String,
  size: Number,
  capturedAt: { type: Date, default: Date.now },
  location: { type: pointSchema, default: undefined }, // where the photo was taken (optional proof)
  superseded: { type: Boolean, default: false },
});

const jobSchema = new Schema(
  {
    jobCode: { type: String, required: true, unique: true },
    bookingCode: { type: String, unique: true, sparse: true }, // customer booking this job fulfils
    serviceman: { type: Schema.Types.ObjectId, ref: 'Serviceman', required: true, index: true },

    // Snapshot of the customer - the customer portal will fill this on booking.
    customer: {
      customerId: { type: Schema.Types.ObjectId },
      name: { type: String, trim: true },
      phone: String,
    },
    vehicle: {
      vehicleType: { type: String, trim: true }, // hatchback / sedan / suv / bike ...
      make: String,
      model: String,
      color: String,
      plateNumber: { type: String, uppercase: true, trim: true },
    },
    serviceName: String,
    serviceSnapshot: {
      includes: { type: [String], default: [] },
      riderInstructions: { type: [String], default: [] },
    },
    scheduledAt: Date,
    durationMin: Number,
    payout: Number, // what the rider earns for this job
    serviceLocation: { address: String, point: { type: pointSchema, default: undefined } },

    status: { type: String, enum: Object.values(JOB_STATUS), default: JOB_STATUS.ASSIGNED, index: true },
    photos: [photoSchema],

    startedAt: Date,
    completedAt: Date, // when serviceman pressed "job done"
    settledAt: Date, // approved and paid
    paymentMode: String, // copied from the booking when it is paid, so the rider's history shows how it was paid
    paymentDetail: String,
    cashDue: Number, // what the rider has to collect when the customer chose cash
    servicemanNote: { type: String, trim: true, maxlength: 300 },
    assignedAt: { type: Date, default: Date.now },
    // Written by the customer portal later.
    customerDecision: {
      decision: { type: String, enum: ['approved', 'rejected', 'rework'] },
      note: String,
      decidedAt: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.photos = (ret.photos || []).filter((p) => !p.superseded);
        delete ret.__v;
        delete ret.id;
        return ret;
      },
    },
  }
);

jobSchema.index({ 'serviceLocation.point': '2dsphere' });

// Latest (non-superseded) photos of one phase.
jobSchema.methods.currentPhotos = function currentPhotos(phase) {
  return this.photos.filter((p) => p.phase === phase && !p.superseded);
};

jobSchema.methods.missingSides = function missingSides(phase) {
  const done = new Set(this.currentPhotos(phase).map((p) => p.side));
  return VEHICLE_SIDES.filter((side) => !done.has(side));
};

jobSchema.methods.isPhaseComplete = function isPhaseComplete(phase) {
  return this.missingSides(phase).length === 0;
};

// { before: { front: true, back: false, ... }, after: { ... } } - drives the checklist UI.
jobSchema.methods.photoChecklist = function photoChecklist() {
  const build = (phase) => {
    const done = new Set(this.currentPhotos(phase).map((p) => p.side));
    return Object.fromEntries(VEHICLE_SIDES.map((side) => [side, done.has(side)]));
  };
  return { before: build(PHOTO_PHASE.BEFORE), after: build(PHOTO_PHASE.AFTER) };
};

export const Job = mongoose.model('Job', jobSchema);