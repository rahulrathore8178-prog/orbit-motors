// import 'dotenv/config'
import mongoose from 'mongoose'
import { readFile } from 'node:fs/promises'

import { Brand } from './src/shared/models/brand.js'

const seed = async () => {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI)

        console.log('Connected to MongoDB')

        // Read JSON data
        const raw = await readFile(
            new URL('./vehicles.json', import.meta.url),
            'utf-8',
        )

        const data = JSON.parse(raw)

        if (!Array.isArray(data)) {
            throw new Error('Invalid vehicle catalogue format')
        }

        // Insert or update each brand
        const operations = data.map((brand) => ({
            replaceOne: {
                filter: { brandId: brand.brandId },
                replacement: brand,
                upsert: true,
            },
        }))

        const result = await Brand.bulkWrite(operations)

        console.log('Vehicle catalogue seeded successfully')
        console.log(`Inserted: ${result.upsertedCount}`)
        console.log(`Modified: ${result.modifiedCount}`)
        console.log(`Matched: ${result.matchedCount}`)
    } catch (error) {
        console.error('Seeding failed:', error)
        process.exitCode = 1
    } finally {
        await mongoose.disconnect()
    }
}

seed()