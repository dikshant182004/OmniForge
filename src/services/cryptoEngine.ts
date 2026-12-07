// Real Web Crypto API engine for OmniForge Security Vault & Developer Studio

const DICEWARE_WORDS = [
  'amber', 'anchor', 'apricot', 'arctic', 'aspen', 'atlas', 'aurora', 'badge',
  'bamboo', 'beacon', 'bison', 'blossom', 'boulder', 'breeze', 'bridge', 'bronze',
  'canyon', 'cascade', 'cedar', 'cinder', 'cipher', 'citadel', 'clover', 'cobalt',
  'comet', 'compass', 'copper', 'coral', 'cosmos', 'crater', 'crimson', 'crystal',
  'cypress', 'dagger', 'dawn', 'delta', 'desert', 'diamond', 'dolphin', 'dragon',
  'drizzle', 'dune', 'eagle', 'echo', 'eclipse', 'emerald', 'ember', 'enigma',
  'falcon', 'feather', 'fern', 'fjord', 'flame', 'flint', 'forest', 'forge',
  'fossil', 'frost', 'galaxy', 'garden', 'garnet', 'geyser', 'glacier', 'granite',
  'grove', 'harbor', 'harvest', 'hazel', 'helium', 'horizon', 'indigo', 'island',
  'ivory', 'jade', 'jasper', 'juniper', 'kestrel', 'kindle', 'lagoon', 'lantern',
  'larch', 'laser', 'laurel', 'lava', 'lichen', 'linden', 'lotus', 'lunar',
  'lynx', 'magnet', 'maple', 'marble', 'meadow', 'mercury', 'meteor', 'mirage',
  'mist', 'monarch', 'mosaic', 'moss', 'nebula', 'nectar', 'nickel', 'nimbus',
  'north', 'oak', 'oasis', 'obsidian', 'ocean', 'olive', 'onyx', 'opal',
  'orbit', 'orchid', 'osprey', 'otter', 'ozone', 'panther', 'pebble', 'pelican',
  'pepper', 'phantom', 'phoenix', 'pine', 'planet', 'plasma', 'platinum', 'plume',
  'polar', 'prism', 'pulse', 'quartz', 'quiver', 'radar', 'raven', 'redwood',
  'reef', 'ridge', 'ripple', 'river', 'robin', 'rocket', 'saffron', 'sage',
  'salmon', 'sapphire', 'saturn', 'scarlet', 'sequoia', 'shadow', 'shale', 'shelter',
  'sierra', 'silver', 'slate', 'solstice', 'sonar', 'spark', 'spruce', 'starlight',
  'stellar', 'stone', 'storm', 'summit', 'sunbeam', 'swift', 'sycamore', 'talon',
  'tangerine', 'tempest', 'thistle', 'thunder', 'timber', 'topaz', 'torrent', 'trail',
  'tundra', 'turbo', 'umbra', 'valley', 'velvet', 'vertex', 'vortex', 'walnut',
  'whisper', 'willow', 'winter', 'wren', 'zenith', 'zephyr', 'zinc', 'zircon',
];

export function randomBytes(length: number): Uint8Array {
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return arr;
}

export function generatePassword(
  length: number,
  opts: { upper: boolean; lower: boolean; digits: boolean; symbols: boolean }
): { password: string; entropyBits: number } {
  let charset = '';
  if (opts.upper) charset += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (opts.lower) charset += 'abcdefghijklmnopqrstuvwxyz';
  if (opts.digits) charset += '0123456789';
  if (opts.symbols) charset += '!@#$%^&*()-_=+[]{};:,.<>?';
  if (!charset) charset = 'abcdefghijklmnopqrstuvwxyz0123456789';

  const bytes = randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i] % charset.length];
  }
  const entropyBits = Math.round(length * Math.log2(charset.length));
  return { password: out, entropyBits };
}

export function generatePassphrase(wordCount = 5, separator = '-'): { passphrase: string; entropyBits: number } {
  const bytes = randomBytes(wordCount * 2);
  const words: string[] = [];
  for (let i = 0; i < wordCount; i++) {
    const idx = ((bytes[i * 2] << 8) | bytes[i * 2 + 1]) % DICEWARE_WORDS.length;
    words.push(DICEWARE_WORDS[idx]);
  }
  return {
    passphrase: words.join(separator),
    entropyBits: Math.round(wordCount * Math.log2(DICEWARE_WORDS.length)),
  };
}

export function generateUuidV4(): string {
  return crypto.randomUUID();
}

export function generateUuidV7(): string {
  const ms = BigInt(Date.now());
  const bytes = randomBytes(16);
  bytes[0] = Number((ms >> 40n) & 0xffn);
  bytes[1] = Number((ms >> 32n) & 0xffn);
  bytes[2] = Number((ms >> 24n) & 0xffn);
  bytes[3] = Number((ms >> 16n) & 0xffn);
  bytes[4] = Number((ms >> 8n) & 0xffn);
  bytes[5] = Number(ms & 0xffn);
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateNanoId(size = 21, alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz-'): string {
  const bytes = randomBytes(size);
  let id = '';
  for (let i = 0; i < size; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}

export async function computeHash(
  data: ArrayBuffer | string,
  alg: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'
): Promise<string> {
  const buf = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest(alg, buf);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeHmac(
  message: string,
  secret: string,
  alg: 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-256'
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: alg },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

const ENC_MAGIC = new Uint8Array([0x4f, 0x46, 0x45, 0x4e, 0x43, 0x31]); // OFENC1

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBytesAesGcm(data: ArrayBuffer, password: string): Promise<Uint8Array> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveAesKey(password, salt);
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, data)
  );
  const out = new Uint8Array(ENC_MAGIC.length + salt.length + iv.length + cipher.length);
  out.set(ENC_MAGIC, 0);
  out.set(salt, ENC_MAGIC.length);
  out.set(iv, ENC_MAGIC.length + salt.length);
  out.set(cipher, ENC_MAGIC.length + salt.length + iv.length);
  return out;
}

export async function decryptBytesAesGcm(payload: ArrayBuffer, password: string): Promise<Uint8Array> {
  const bytes = new Uint8Array(payload);
  for (let i = 0; i < ENC_MAGIC.length; i++) {
    if (bytes[i] !== ENC_MAGIC[i]) {
      throw new Error('Invalid .enc header — expected OmniForge AES-256-GCM package.');
    }
  }
  const saltStart = ENC_MAGIC.length;
  const ivStart = saltStart + 16;
  const dataStart = ivStart + 12;
  const salt = bytes.slice(saltStart, ivStart);
  const iv = bytes.slice(ivStart, dataStart);
  const cipher = bytes.slice(dataStart);
  const key = await deriveAesKey(password, salt);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, cipher);
  return new Uint8Array(plain);
}

export async function encryptTextToBase64(text: string, password: string): Promise<string> {
  const encrypted = await encryptBytesAesGcm(new TextEncoder().encode(text).buffer, password);
  let bin = '';
  for (let i = 0; i < encrypted.length; i++) bin += String.fromCharCode(encrypted[i]);
  return btoa(bin);
}

export async function decryptTextFromBase64(b64: string, password: string): Promise<string> {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const plain = await decryptBytesAesGcm(bytes.buffer, password);
  return new TextDecoder().decode(plain);
}

export function decodeBase32(input: string): Uint8Array {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) throw new Error(`Invalid Base32 character: ${ch}`);
    bits += idx.toString(2).padStart(5, '0');
  }
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  return out;
}

export async function computeTotp(secretBase32: string, stepSeconds = 30, digits = 6): Promise<{ code: string; remaining: number }> {
  const keyBytes = decodeBase32(secretBase32);
  const nowSec = Math.floor(Date.now() / 1000);
  const counter = Math.floor(nowSec / stepSeconds);
  const remaining = stepSeconds - (nowSec % stepSeconds);

  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  view.setUint32(4, counter, false);

  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counterBuf));
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  const otp = (binCode % Math.pow(10, digits)).toString().padStart(digits, '0');
  return { code: otp, remaining };
}

function arrayBufferToPem(buf: ArrayBuffer, label: string): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin).match(/.{1,64}/g)?.join('\n') ?? '';
  return `-----BEGIN ${label}-----\n${b64}\n-----END ${label}-----`;
}

export async function generateAsymmetricKeyPair(
  kind: 'RSA-2048' | 'RSA-4096' | 'ECDSA-P256' | 'ECDSA-P384'
): Promise<{ publicKeyPem: string; privateKeyPem: string; jwkPublic: string }> {
  const params: RsaHashedKeyGenParams | EcKeyGenParams =
    kind.startsWith('RSA')
      ? {
          name: 'RSASSA-PKCS1-v1_5',
          modulusLength: kind === 'RSA-4096' ? 4096 : 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256',
        }
      : {
          name: 'ECDSA',
          namedCurve: kind === 'ECDSA-P384' ? 'P-384' : 'P-256',
        };
  const kp = await crypto.subtle.generateKey(params, true, ['sign', 'verify']);
  const pubSpki = await crypto.subtle.exportKey('spki', kp.publicKey);
  const privPkcs8 = await crypto.subtle.exportKey('pkcs8', kp.privateKey);
  const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
  return {
    publicKeyPem: arrayBufferToPem(pubSpki, 'PUBLIC KEY'),
    privateKeyPem: arrayBufferToPem(privPkcs8, 'PRIVATE KEY'),
    jwkPublic: JSON.stringify(jwk, null, 2),
  };
}

function base64UrlEncode(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeJwtParts(token: string): {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  signingInput: string;
} {
  const parts = token.trim().split('.');
  if (parts.length < 2) throw new Error('Invalid JWT format (expected header.payload.signature).');
  const parseB64Url = (s: string) => {
    const pad = s.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(escape(atob(pad)));
    return JSON.parse(json) as Record<string, unknown>;
  };
  return {
    header: parseB64Url(parts[0]),
    payload: parseB64Url(parts[1]),
    signature: parts[2] ?? '',
    signingInput: `${parts[0]}.${parts[1]}`,
  };
}

export async function signJwtHs256(payload: Record<string, unknown>, secret: string): Promise<string> {
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const input = `${headerB64}.${payloadB64}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)));
  return `${input}.${base64UrlEncode(sig)}`;
}

export async function verifyJwtHs256(token: string, secret: string): Promise<boolean> {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return false;
  const input = `${parts[0]}.${parts[1]}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expected = base64UrlEncode(
    new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)))
  );
  return expected === parts[2];
}
