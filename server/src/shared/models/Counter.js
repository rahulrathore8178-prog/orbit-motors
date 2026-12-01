import mongoose from 'mongoose';

// One document per sequence ("staff:SM", "staff:CM", "job") - powers readable IDs.
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } }, { versionKey: false });

export const Counter = mongoose.model('Counter', counterSchema);
