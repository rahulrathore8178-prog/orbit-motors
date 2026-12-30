import mongoose from 'mongoose'
import { config } from './config/index.js'

export async function connectDb(uri = config.mongoUri) {
  mongoose.set('strictQuery', true)
  mongoose.set('autoIndex', false)
  await mongoose.connect(uri, { dbName: 'orbit-motors', serverSelectionTimeoutMS: 5000 })
  await mongoose.connection.syncIndexes()
}

export const disconnectDb = () => mongoose.disconnect()
