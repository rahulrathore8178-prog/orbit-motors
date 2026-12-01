import bcrypt from 'bcryptjs'
import { connectDb, disconnectDb } from '../db.js'
import { User } from '../shared/models/User.js'

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = 'Admin' } = process.env

if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters) in server/.env, then run again.')
  process.exit(1)
}

await connectDb()
const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10)
await User.findOneAndUpdate(
  { email: ADMIN_EMAIL.trim().toLowerCase() },
  { $set: { name: ADMIN_NAME, passwordHash, role: 'admin' } },
  { upsert: true, setDefaultsOnInsert: true },
)
console.log(`Admin ready: ${ADMIN_EMAIL.trim().toLowerCase()}`)
await disconnectDb()
