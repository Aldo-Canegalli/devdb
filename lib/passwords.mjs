import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}
export function verifyPassword(password, hash) {
  if (!hash?.startsWith('scrypt:')) return false
  const [, salt, value] = hash.split(':')
  const expected = Buffer.from(value, 'hex')
  const actual = scryptSync(password, salt, 64)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
