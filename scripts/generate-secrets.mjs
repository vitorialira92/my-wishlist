#!/usr/bin/env node
// Gera segredos fortes para o .env.local / Vercel. Não grava nada em disco.
import { randomBytes, randomInt } from 'node:crypto'

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
function adminCode(groups = 4, size = 5) {
  return Array.from({ length: groups }, () =>
    Array.from({ length: size }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''),
  ).join('-')
}

const onlyAdmin = process.argv.includes('--admin')
if (onlyAdmin) {
  console.log(adminCode())
} else {
  console.log(`ADMIN_ACCESS_CODE=${adminCode()}`)
  console.log(`SESSION_SECRET=${randomBytes(32).toString('base64url')}`)
  console.log(`CODE_ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`)
}
