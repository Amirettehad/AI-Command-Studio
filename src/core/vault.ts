/* Encrypted API-key vault.
 *
 * Keys are encrypted at rest with AES-GCM-256. The key material is a
 * non-extractable CryptoKey generated on this device and stored in IndexedDB.
 * WebCrypto does not expose raw key bytes to JavaScript, so plaintext keys
 * never appear in storage, exports or logs.
 *
 * SECURITY LIMITATION (transparent): this is browser-local protection, not a
 * server-side secret store. It protects against casual inspection of storage
 * and accidental export leaks, but anyone who can run JavaScript in this app
 * origin (e.g. an XSS) or full device access can use the vault. AI Command
 * Studio ships with no backend; a trusted server-side proxy is the recommended
 * hardening path for shared/high-value keys (see Settings > Security).
 */

import { dbGet, dbPut, dbDelete, dbAll } from './idb';

const VAULT_KEY_ID = '__vault_key__';

type VaultKeyRecord = { id: string; wrapped: JsonWebKey[] };
type SecretRecord = { id: string; name?: string; iv: number[]; ct: number[]; createdAt: string };

let vaultKey: CryptoKey | null = null;
let vaultReady: Promise<CryptoKey | null> | null = null;

async function getOrCreateVaultKey(): Promise<CryptoKey | null> {
  if (vaultKey) return vaultKey;
  if (!crypto.subtle) return null;
  const rec = await dbGet<VaultKeyRecord>('secure', VAULT_KEY_ID);
  if (rec) {
    vaultKey = await crypto.subtle.importKey(
      'jwk', rec.wrapped[0], { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']
    );
    return vaultKey;
  }
  vaultKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const exported = await crypto.subtle.exportKey('jwk', vaultKey);
  await dbPut('secure', { id: VAULT_KEY_ID, wrapped: [exported] } as VaultKeyRecord & { id: string });
  return vaultKey;
}

export async function initVault(): Promise<boolean> {
  if (!vaultReady) {
    vaultReady = getOrCreateVaultKey().catch(() => null);
  }
  const k = await vaultReady;
  return !!k;
}

export async function vaultSet(name: string, secret: string): Promise<void> {
  const key = await getOrCreateVaultKey();
  if (!key) throw new Error('WebCrypto unavailable');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(secret));
  await dbPut('secure', {
    id: name,
    iv: Array.from(iv),
    ct: Array.from(new Uint8Array(ct)),
    createdAt: new Date().toISOString()
  } as SecretRecord & { id: string });
}

export async function vaultGet(name: string): Promise<string | null> {
  const key = await getOrCreateVaultKey();
  if (!key) return null;
  const rec = await dbGet<SecretRecord>('secure', name);
  if (!rec) return null;
  try {
    const pt = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(rec.iv) }, key, new Uint8Array(rec.ct)
    );
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

export async function vaultDelete(name: string): Promise<void> {
  await dbDelete('secure', name);
}

export async function vaultList(): Promise<{ name: string; createdAt: string }[]> {
  const all = await dbAll<SecretRecord>('secure');
  return all
    .filter((r) => r.id !== VAULT_KEY_ID && r.createdAt)
    .map((r) => ({ name: r.name ?? r.id, createdAt: r.createdAt }));
}
