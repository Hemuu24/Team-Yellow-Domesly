import * as Crypto from 'expo-crypto';

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = (text: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);

export async function hashPassword(password: string): Promise<{ salt: string; passwordHash: string }> {
  const salt = toHex(await Crypto.getRandomBytesAsync(16));
  return { salt, passwordHash: await sha256(salt + password) };
}

export async function verifyPassword(password: string, salt: string, passwordHash: string): Promise<boolean> {
  return (await sha256(salt + password)) === passwordHash;
}
