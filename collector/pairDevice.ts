import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { loadOrCreateDeviceKey, publicKeyFrom, signStatement } from './lib/signing';

const ORIGIN = 'https://ledger.imagineqira.com';
const file = path.join(process.cwd(), 'profile', 'device-pairing.json');
const secretFile = path.join(process.cwd(), '.tokens-cache', 'paired-device.json');
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const random = () => randomBytes(32).toString('hex');
type Pending = { pairingId: string; secret: string; keyId: string; expiresAt: number };
function saveLocal(filePath: string, data: unknown) {
  mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
  const temp = filePath + '.' + random() + '.tmp';
  writeFileSync(temp, JSON.stringify(data) + '\n', { mode: 0o600, flag: 'wx' });
  renameSync(temp, filePath);
}
async function request(route: string, body: unknown) {
  const response = await fetch(ORIGIN + '/api/device-pair/' + route, {
    method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error('Device pairing unavailable or failed (' + response.status + '). Your local evidence remains private.');
  return data;
}
async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Run device pairing from an interactive terminal.');
  if (existsSync(secretFile)) {
    console.log('A local paired-device credential already exists. No publication consent has been granted.');
    return;
  }
  const { privateKeyPem } = loadOrCreateDeviceKey();
  const { base64: publicKey, keyId } = publicKeyFrom(privateKeyPem);
  let pending: Pending | undefined;
  if (existsSync(file)) {
    try {
      const saved = JSON.parse(readFileSync(file, 'utf8')) as Pending;
      if (saved.keyId === keyId && saved.expiresAt > Date.now() && /^[a-f0-9]{64}$/.test(saved.pairingId) && /^[a-f0-9]{64}$/.test(saved.secret)) pending = saved;
    } catch { /* invalid or expired pairing must not be reused */ }
  }
  if (!pending) {
    const secret = random();
    const statement = { keyId, nonce: random(), publicKey, secretHash: sha(secret), scope: 'ledger_device_pair_v1' };
    const result = await request('start', { ...statement, proof: signStatement(statement, privateKeyPem) });
    if (!/^[a-f0-9]{64}$/.test(result?.pairingId) || typeof result.expiresIn !== 'number' || result.expiresIn <= 0 || result.expiresIn > 600) throw new Error('Invalid pairing response.');
    pending = { pairingId: result.pairingId, keyId, secret, expiresAt: Date.now() + result.expiresIn * 1000 };
    saveLocal(file, pending);
  }
  console.log('Open this page and approve the device key shown below:');
  console.log(ORIGIN + '/account?pair=' + pending.pairingId);
  console.log('Device key: ' + keyId);
  console.log('Pairing does not upload or publish your activity.');
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    await rl.question('Press Enter after you approve the device in your browser, or Ctrl+C to finish later. ');
  } finally { rl.close(); }
  const result = await request('claim', { pairingId: pending.pairingId, secret: pending.secret });
  if (result?.status === 'pending') {
    console.log('Not approved yet. Run the pairing command again after approving in your browser.');
    return;
  }
  if (result?.status !== 'paired' || result.keyId !== keyId) throw new Error('Pairing could not be confirmed.');
  saveLocal(secretFile, { keyId, secret: pending.secret, pairedAt: new Date().toISOString() });
  console.log('Device paired. Your activity is still private.');
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : 'Device pairing failed.'); process.exitCode = 1; });
