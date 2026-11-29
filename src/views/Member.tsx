/**
 * A single member's public profile at #/u/<handle>.
 *
 * The member's snapshot is fetched from the URL THEY host and verified in the
 * visitor's browser before anything is presented as measured. If the signature
 * fails, the profile still renders — but the failure is shown prominently rather
 * than hidden, because silently displaying unverified numbers as verified is the
 * exact failure this project exists to avoid.
 */

import { useEffect, useState } from 'react';
import { loadRegistry, type RegistryMember, type SignatureState } from '../lib/registry';
import { verifySnapshotInBrowser } from '../lib/verify';
import { loadKeyTrustMaterials } from '../lib/keyTrust';
import { PublicUsageSnapshot } from '../lib/usage';
import { ProfileView } from './ProfileView';
import { SignatureBadge } from './Directory';
import { InviteForm } from './InviteForm';
import { href } from '../lib/router';
import { ErrorBoundary } from './ErrorBoundary';
import { safeUrl, linkProps } from '../lib/safeUrl';

interface State {
  status: 'loading' | 'ready' | 'missing' | 'error';
  member?: RegistryMember;
  snapshot?: PublicUsageSnapshot;
  signature: SignatureState;
  reason?: string;
  keyId?: string;
  message?: string;
}

export function Member({ handle }: { handle: string }) {
  const [attempt,setAttempt]=useState(0);
  const [state, setState] = useState<State>({ status: 'loading', signature: 'checking' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', signature: 'checking' });

    (async () => {
      try {
        const [registry, trust] = await Promise.all([loadRegistry(), loadKeyTrustMaterials()]);
        const member = registry.members.find((m) => m.handle === handle);
        if (!member) {
          if (!cancelled) setState({ status: 'missing', signature: 'unreachable' });
          return;
        }

        const url = member.snapshotUrl.startsWith('/')
          ? `${import.meta.env.BASE_URL.replace(/\/$/, '')}${member.snapshotUrl}`
          : member.snapshotUrl;
        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok) throw new Error(`snapshot HTTP ${response.status}`);
        const snapshot = (await response.json()) as PublicUsageSnapshot;

        const outcome = await verifySnapshotInBrowser(
          snapshot as unknown as Record<string, unknown>,
          trust.revokedKeyIds,
          trust.history,
        );
        if (cancelled) return;
        setState({
          status: 'ready',
          member,
          snapshot,
          signature: outcome.state,
          reason: outcome.reason,
          keyId: outcome.keyId,
        });
      } catch (error) {
        if (!cancelled) {
          setState({
            status: 'error',
            signature: 'unreachable',
            message: error instanceof Error ? error.message : 'could not load profile',
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [handle,attempt]);

  if (state.status === 'loading') {
    return (
      <div className="profile-skeleton" aria-busy="true" aria-label="Loading profile and verifying signature">
        <div className="skeleton" style={{ height: 140, borderRadius: 22 }} />
        <div className="skeleton sk-row" style={{ width: '40%' }} />
        <div className="skeleton sk-row" style={{ width: '70%' }} />
        <div className="skeleton" style={{ height: 120, borderRadius: 18 }} />
        <p className="muted">Loading profile and verifying its signature in your browser…</p>
      </div>
    );
  }

  if (state.status === 'missing') {
    return (
      <section className="panel wide-panel">
        <h2>No such profile</h2>
        <p className="muted">
          Nobody with the handle <code>{handle}</code> is in the directory.
        </p>
        <p>
          <a href={href({ name: 'directory' })}>Browse people</a> · <a href={href({ name: 'join' })}>Add your profile</a>
        </p>
      </section>
    );
  }

  if (state.status === 'error' || !state.snapshot || !state.member) {
    return (
      <section className="panel wide-panel">
        <h2>Profile unavailable</h2>
        <p className="muted">
          This public record could not be loaded. It may be temporarily unavailable.
        </p>
        <p>
          <button type="button" className="btn btn-primary" onClick={()=>setAttempt(v=>v+1)}>Try again</button> <a href={href({ name: 'directory' })}>Back to people</a>
        </p>
      </section>
    );
  }

  const profile = state.snapshot.profile;
  const failed = state.signature === 'invalid';
  const hosted = state.member.snapshotUrl.startsWith('/api/publish/v1/snapshots/')||state.member.snapshotUrl.startsWith('https://ledger.imagineqira.com/api/publish/v1/snapshots/');

  return (
    <>
      <div className={`member-banner ${failed ? 'member-banner-bad' : ''}`}>
        <div>
          <a href={href({ name: 'directory' })}>← People</a>
        </div>
        <SignatureBadge state={state.signature} reason={state.reason} />
      </div>

      {failed && (
        <section className="panel wide-panel alert" role="alert">
          <h2>This snapshot did not verify</h2>
          <p>{state.reason}</p>
          <p className="muted">
            The figures below are shown for transparency but must not be treated as measured. A snapshot that
            fails verification may have been altered after it was signed.
          </p>
        </section>
      )}

      {state.signature === 'unsigned' && (
        <section className="panel wide-panel">
          <p className="muted">
            {state.reason} Numbers below are unverified — treat them as self-reported.
          </p>
        </section>
      )}

      {profile ? (
        <ErrorBoundary label={`the profile for @${handle}`}>
          <ProfileView
            profile={profile}
            daily={state.snapshot.daily}
            integrity={state.snapshot.integrity}
            keyId={state.keyId}
            handle={handle}
            claimAuthority={state.snapshot.claimAuthority}
            durability={state.snapshot.durability}
            telemetry={state.snapshot.telemetry}
            snapshotUrl={state.member.snapshotUrl}
          />

          <details className="jcard jcard-pad customer-profile-details" style={{ marginTop: 12 }}>
            <summary>Invite this person to an opportunity</summary>
            <p className="muted">
              Invite this person to paid evaluations, research, beta programs, contracts, or interviews.
              Compensation, time, and scope are required — activity volume is not a substitute for terms.
            </p>
            <InviteForm handle={handle} displayName={state.member.displayName} />
          </details>
        </ErrorBoundary>
      ) : (
        <section className="panel wide-panel">
          <h2>{state.member.displayName}</h2>
          <p className="muted">This member's snapshot has no profile block yet.</p>
        </section>
      )}

      <details className="panel customer-profile-details">
        <summary>Record source and verification</summary>
        <div className="kv">
          <div>
            <span>Snapshot source</span>
            <strong>
              {(() => {
                const safe = safeUrl(state.member.snapshotUrl);
                return safe
                  ? <a href={safe.href} {...linkProps(safe)}>{hosted?'Hosted by Ledger':'Member-provided source'}</a>
                  : <span>{hosted?'Hosted by Ledger':'Member-provided source'}</span>;
              })()}
            </strong>
          </div>
          <div>
            <span>Generated</span>
            <strong>{state.snapshot.generatedAt?.slice(0, 19).replace('T', ' ')} UTC</strong>
          </div>
          <div>
            <span>Signing key</span>
            <strong>{state.keyId ?? '—'}</strong>
          </div>
          <div>
            <span>Measured by</span>
            <strong>{(state.snapshot as { sourceOfTruth?: string }).sourceOfTruth ?? 'unknown'}</strong>
          </div>
        </div>
        <p className="muted">
          Device-signed activity record — re-checked in your browser; this site did not vouch for it.
          The signature confirms integrity and signing key of this snapshot. It does not independently prove
          identity, authorship, skill, source honesty, permission, or outcomes.{' '}
          <a href={href({ name: 'verify' })}>How signatures work</a>
        </p>
      </details>
    </>
  );
}
