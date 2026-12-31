// Checks the Razorpay keys the server would use: npm run check:razorpay
// Prints no secrets, and only reads from Razorpay (no order is created).
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const file = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : null
const { config } = await import('../config/index.js')
const { razorpayKeyId: id, razorpayKeySecret: secret, razorpayApiUrl: url } = config

const problems = []
if (!file) problems.push('No .env file in this folder. It must be server/.env (not client/.env).')
for (const name of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET']) {
    const value = process.env[name] ?? ''
    if (!value) problems.push(`${name} is empty or missing.`)
    if (/\s|["']/.test(value)) problems.push(`${name} contains a space or quote character.`)
    if (file?.[name] !== undefined && file[name] !== value)
        problems.push(`${name} is also set in your terminal or system environment, and that value overrides .env.`)
}
if (id && !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(id))
    problems.push('RAZORPAY_KEY_ID should start with rzp_test_ or rzp_live_. Are the ID and secret swapped?')
if (secret.startsWith('rzp_')) problems.push('RAZORPAY_KEY_SECRET holds a key ID, not the secret.')

console.log(`Key ID: ${id ? `${id.slice(0, 13)}...${id.slice(-4)} (${id.length} chars)` : '(none)'}`)
console.log(`Secret: ${secret.length} chars`)
console.log(`API:    ${url}`)
for (const p of problems) console.log(`PROBLEM: ${p}`)

if (!id || !secret) process.exit(1)
try {
    const res = await fetch(`${url}/orders?count=1`, {
        headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
        signal: AbortSignal.timeout(10_000),
    })
    if (res.ok) console.log('OK: Razorpay accepted these keys. Restart the server so it loads them.')
    else if (res.status === 401)
        console.log('FAILED (401): Razorpay rejected this ID and secret pair. Generate a new key and copy BOTH values into server/.env.')
    else console.log(`FAILED (${res.status}): Razorpay answered, but with an error.`)
    process.exitCode = res.ok ? 0 : 1
} catch (err) {
    console.log(`FAILED: could not reach Razorpay (${err.cause?.code ?? err.message}).`)
    process.exitCode = 1
}