import mongoose from 'mongoose';

// GeoJSON point. NOTE: coordinates are [longitude, latitude] (Mongo's order).
export const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
  },
  { _id: false }
);
    
export const toPoint = (latitude, longitude) => ({ type: 'Point', coordinates: [longitude, latitude] });
