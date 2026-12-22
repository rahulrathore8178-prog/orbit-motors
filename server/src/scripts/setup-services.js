import { connectDb, disconnectDb } from '../db.js'
import { Service } from '../shared/models/Service.js'

await connectDb()

await Service.updateOne(
    { key: 'express' },
    {
        $set: {
            category: 'Exterior',
            image: 'https://images.unsplash.com/photo-1601362840469-51e4d8d58785?auto=format&fit=crop&w=800&q=80',
            doorstepFee: { enabled: true, amount: 49 },
            includes: [
                'High-pressure wash from roof to wheels',
                'Thick pressure foam sprayed into every deep crevice',
                'Gentle hand rubbing for a crystal-clear finish',
                'Pressure water rinse to flush out all foam and dirt',
                'Alloy wheels and tyres scrubbed spotless',
                'Door jambs, bonnet and boot edges cleaned',
                'Glass and mirrors wiped streak-free',
                'Dry microfibre wipe to remove every last bit of dust',
                'Final quality check before we leave',
            ],
        },
        $setOnInsert: {
            name: 'Express Exterior',
            price: 299,
            duration: 25,
            blurb: 'Exterior rinse + hand dry',
            icon: 'Zap',
            riderInstructions: [
                'Confirm the car and plate with the customer',
                'Foam-wash the exterior top to bottom',
                'Rinse the tyres',
                'Hand-dry the paint and glass',
            ],
        },
    },
    { upsert: true },
)

const { deletedCount } = await Service.deleteMany({ key: { $ne: 'express' } })
console.log(`Express saved. Removed ${deletedCount} other service(s).`)
await disconnectDb()