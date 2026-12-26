import mongoose from 'mongoose'

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

const schema = new mongoose.Schema({
    brandId: { type: String, required: true, uppercase: true },
    brandName: { type: String, required: true },
    modelId: { type: String, required: true, uppercase: true },
    modelName: { type: String, required: true },
    category: { type: String, required: true }, // CarCategory.key
    slug: { type: String, index: true },
    searchText: String,
    active: { type: Boolean, default: true },
}, { timestamps: true })

schema.index({ brandId: 1, modelId: 1 }, { unique: true })
schema.pre('validate', function () {
    this.searchText = `${this.brandName} ${this.modelName}`.toLowerCase()
    this.slug = slug(this.searchText)
})

export const CarModel = mongoose.model('CarModel', schema)