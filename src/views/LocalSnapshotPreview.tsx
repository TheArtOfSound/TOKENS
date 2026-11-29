import { useRef, useState, type ChangeEvent } from 'react';
import { verifySnapshotInBrowser } from '../lib/verify';

type Preview = { name: string; tokens: number; days: number | null; providers: string[]; generatedAt: string; signature: string };
const MAX_FILE_BYTES = 512 * 1024;
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** Reads the chosen file in memory only. No API request or persistent browser storage. */
export function LocalSnapshotPreview() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const id = ++generation.current;
    setPreview(null);
    setError('');
    setBusy(true);
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Choose a Ledger snapshot smaller than 512 KB.');
      const snapshot = record(JSON.parse(await file.text()));
      if (snapshot.isSampleData === true) throw new Error('This is sample data. Measure your own activity first.');
      const totals = record(snapshot.totals);
      const tokens = count(totals.totalTokens);
      if (tokens === null || typeof snapshot.generatedAt !== 'string' || !Number.isFinite(Date.parse(snapshot.generatedAt))) {
        throw new Error('This is not a supported Ledger activity snapshot.');
      }
      const verification = await verifySnapshotInBrowser(snapshot);
      if (verification.state !== 'valid' && verification.state !== 'historical') {
        throw new Error('Snapshot signature could not be verified: ' + verification.reason);
      }
      const profile = record(snapshot.profile);
      const identity = record(profile.identity);
      const activity = record(profile.activity);
      if (id !== generation.current) return;
      setPreview({
        name: typeof identity.displayName === 'string' ? identity.displayName : 'Your activity',
        tokens,
        days: count(activity.activeDays),
        providers: Object.keys(record(snapshot.providers)),
        generatedAt: snapshot.generatedAt,
        signature: verification.state,
      });
    } catch (err) {
      if (id === generation.current) setError(err instanceof Error ? err.message : 'Could not open the snapshot.');
    } finally {
      if (id === generation.current) setBusy(false);
    }
  }
  return (
    <div className="jcard jcard-pad wizard-step">
      <p className="section-kicker">PRIVATE PREVIEW</p>
      <h2>3. See your activity</h2>
      <p className="jcard-sub">Open the <code>public/data/latest.json</code> file created by your collector. This preview stays in this browser tab; nothing is uploaded.</p>
      <label htmlFor="local-ledger-snapshot">Choose your signed Ledger snapshot</label>
      <input id="local-ledger-snapshot" type="file" accept=".json,application/json" onChange={(event) => void chooseFile(event)} disabled={busy} />
      {busy ? <p role="status">Checking signature…</p> : null}
      {error ? <p className="join-error" role="alert">{error}</p> : null}
      {preview ? (
        <div className="account-boundary" role="status">
          <h3>{preview.name}</h3>
          <dl>
            <dt>Reported token volume (includes cached usage)</dt><dd>{preview.tokens.toLocaleString()}</dd>
            <dt>Active days</dt><dd>{preview.days?.toLocaleString() ?? 'Not reported'}</dd>
            <dt>Providers</dt><dd>{preview.providers.join(', ') || 'None reported'}</dd>
            <dt>Measured</dt><dd>{new Date(preview.generatedAt).toLocaleString()}</dd>
          </dl>
          <p>Signature valid against the embedded device key. This does not verify identity, skill, source honesty, or current revocation status.</p>
          <button className="btn btn-ghost" type="button" onClick={() => { generation.current++; setPreview(null); setError(''); }}>Clear private preview</button>
        </div>
      ) : null}
    </div>
  );
}
