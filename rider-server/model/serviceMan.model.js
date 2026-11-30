import mongoose from "mongoose";

const serviceManSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    phone: {
        type: String,
        required: true
    },
    address: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['active', 'inactive', 'onjob'],
        default: 'inactive'
    },
    aadhar: {
        type: String,
        required: true,
    },

});

serviceManSchema.index({ location: '2dsphere' });
serviceManSchema.index({ status: 1, 'availability.state': 1, homeZone: 1 }); // dispatch lookups

const ServiceMan = mongoose.model('ServiceMan', serviceManSchema);