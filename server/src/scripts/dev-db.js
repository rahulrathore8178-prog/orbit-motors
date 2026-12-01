// Local-only MongoDB for machines without a mongod install. Data persists in ./.mongo-data.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MongoMemoryServer } from 'mongodb-memory-server'

const dbPath = fileURLToPath(new URL('../../.mongo-data', import.meta.url))
mkdirSync(dbPath, { recursive: true })

const mongod = await MongoMemoryServer.create({ instance: { port: 27017, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' } })
console.log(`MongoDB ready at ${mongod.getUri()}`)

const stop = async () => {
  await mongod.stop({ doCleanup: false })
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
