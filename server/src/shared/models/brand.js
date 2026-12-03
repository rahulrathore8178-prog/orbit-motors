import mongoose from 'mongoose'

const ModelSchema = new mongoose.Schema(
    {
        modelId: {
            type: String,
            required: true,
        },
        modelName: {
            type: String,
            required: true,
        },
        categoryId: {
            type: String,
            required: true,
            enum: ['HATCHBACK', 'SEDAN', 'SUV', 'MUV'],
        },
    },
    { _id: false },
)

const BrandSchema = new mongoose.Schema(
    {
        brandId: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
        },
        brandName: {
            type: String,
            required: true,
        },
        models: {
            type: [ModelSchema],
            default: [],
        },
    },
    { timestamps: true },
)

export const Brand = mongoose.model('Brand', BrandSchema)