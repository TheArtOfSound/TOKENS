import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { verifySnapshot } from './lib/signing';
import { runNpmScript } from './lib/runNpmScript';

const ORIGIN = 'https://ledger.imagineqira.com';
const credential = path.join(process.cwd(), '.tokens-cache', 'paired-device.json');
async function api(route: string, method = 'GET', secret?: string, body?: unknown) {
  const r = await fetch(ORIGIN + '/api/publish/v1/' + route, {
    method, redirect: 'error', signal: AbortSignal.timeout(20000),
    headers: { accept: 'application/json', ...(secret ? { authorization: 'Bearer ' + secret } : {}), ...(body === undefined ? {} : {'content-type': 'application/json'}) },
    ...(body === undefined ? {} : {body: JSON.stringify(body)}),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(data?.error?.message || 'Managed publication is unavailable (' + r.status + '). Nothing further was uploaded.');
  return data;
}
async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('An interactive terminal is required for publication consent.');
  const health = await api('health');
  if (health?.service !== 'ledger-managed-publication' || health.version !== 1) throw new Error('Managed publication is not available on this deployment.');
  const file = path.join(process.cwd(), 'public', 'data', 'latest.json');
  if (!existsSync(file)) throw new Error('Measure your activity first with npm run collect.');
  const snapshot = JSON.parse(readFileSync(file, 'utf8'));
  if (!verifySnapshot(snapshot).valid || snapshot.isSampleData !== false) throw new Error('A valid signed non-sample snapshot is required.');
  if (!existsSync(credential)) runNpmScript('pair:device');
  if (!existsSync(credential)) throw new Error('Device not paired. Your record remains private.');
  const {secret,keyId} = JSON.parse(readFileSync(credential,'utf8'));
  if (typeof secret !== 'string' || !/^[a-f0-9]{64}$/.test(secret) || keyId !== snapshot.signature?.keyId) throw new Error('The paired device does not match the snapshot signing key.');
  const account = await api('me','GET',secret);
  if (typeof account?.handle !== 'string' || !/^[a-z0-9][a-z0-9-]{1,38}$/.test(account.handle)) throw new Error('Could not confirm the owned handle.');
  console.log('Public profile: ' + ORIGIN + '/u/' + account.handle);
  console.log('Reported tokens: ' + Number(snapshot.totals?.totalTokens ?? 0).toLocaleString());
  console.log('Providers: ' + Object.keys(snapshot.providers ?? {}).join(', '));
  console.log('This publishes the entire signed sanitized snapshot, including profile fields, daily activity, model names, and any included work/project metadata. It will be publicly searchable and may be archived by third parties.');
  console.log('Review the exact JSON in: ' + file);
  const rl = createInterface({input:process.stdin,output:process.stdout});
  try {
    if ((await rl.question('Show full JSON now? [y/N] ')).trim().toLowerCase() === 'y') console.log(JSON.stringify(snapshot,null,2));
    if ((await rl.question('Type PUBLISH to list this exact record publicly: ')).trim() !== 'PUBLISH') {console.log('Kept private.');return;}
  } finally {rl.close();}
  const result = await api('publish','POST',secret,{handle:account.handle,snapshot,publicationConsent:true,consentVersion:'managed-public-v1',payloadSha256:snapshot.signature.payloadSha256});
  if (result?.status !== 'published' || result.payloadSha256 !== snapshot.signature.payloadSha256) throw new Error('Server did not confirm publication.');
  const check = await api('snapshots/'+account.handle);
  if (!verifySnapshot(check).valid || check.signature?.payloadSha256 !== snapshot.signature.payloadSha256) throw new Error('Publication could not be verified by public readback. Check your account.');
  console.log('Published and verified: ' + ORIGIN + '/u/' + account.handle);
  console.log('Withdraw through your Ledger account. Third-party archives may retain copies.');
}
main().catch((err:unknown)=>{console.error(err instanceof Error?err.message:'Publication failed.');process.exitCode=1;});
