import { isProd } from '../../config/index.js'

/**
 * Delivers a one-time code. For now it prints to the server console.
 * When Firebase (or an SMS provider) is added, only this file changes.
 */
export async function sendOtp(phone, code) {
    if (isProd) throw new Error('OTP delivery is not configured yet')
    console.log(`\n[OTP] ${phone}  ->  ${code}   (valid for 5 minutes)\n`)
}