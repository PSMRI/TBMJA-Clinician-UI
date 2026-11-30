import * as CryptoJS from 'crypto-js';

/**
 * Login password encryption - byte-for-byte what MMU-UI's login screen does, because the AMRIT
 * Common-API decrypts it with the same scheme. Do not change without changing the backend.
 *
 *   key  = PBKDF2-SHA512(passPhrase, salt, 1989 iterations, 256 bit)
 *   out  = hex(salt:32 bytes) + hex(iv:16 bytes) + base64(AES-CBC(plainText, key, iv))
 */
const KEY_SIZE_BITS = 256;
const IV_SIZE_BITS = 128;
const ITERATIONS = 1989;

/** Shared passphrase used by all AMRIT front-ends for the login payload (client-side obfuscation, not a secret). */
export const LOGIN_PASSPHRASE = 'Piramal12Piramal';

const deriveKey = (passPhrase: string, saltHex: string) =>
  CryptoJS.PBKDF2(passPhrase, CryptoJS.enc.Hex.parse(saltHex), {
    hasher: CryptoJS.algo.SHA512,
    keySize: KEY_SIZE_BITS / 32,
    iterations: ITERATIONS,
  });

export function encryptPassword(plainText: string, passPhrase = LOGIN_PASSPHRASE): string {
  const iv = CryptoJS.lib.WordArray.random(IV_SIZE_BITS / 8).toString(CryptoJS.enc.Hex);
  const salt = CryptoJS.lib.WordArray.random(KEY_SIZE_BITS / 8).toString(CryptoJS.enc.Hex);
  const encrypted = CryptoJS.AES.encrypt(plainText, deriveKey(passPhrase, salt), {
    iv: CryptoJS.enc.Hex.parse(iv),
  });
  return salt + iv + encrypted.ciphertext.toString(CryptoJS.enc.Base64);
}

/** Inverse of {@link encryptPassword}. Only the in-browser mock backend needs this. */
export function decryptPassword(payload: string, passPhrase = LOGIN_PASSPHRASE): string {
  const saltHex = payload.slice(0, (KEY_SIZE_BITS / 8) * 2);
  const ivHex = payload.slice(saltHex.length, saltHex.length + (IV_SIZE_BITS / 8) * 2);
  const cipherB64 = payload.slice(saltHex.length + ivHex.length);
  const params = CryptoJS.lib.CipherParams.create({
    ciphertext: CryptoJS.enc.Base64.parse(cipherB64),
  });
  return CryptoJS.AES.decrypt(params, deriveKey(passPhrase, saltHex), {
    iv: CryptoJS.enc.Hex.parse(ivHex),
  }).toString(CryptoJS.enc.Utf8);
}
