/**
 * Production onboarding for the current static Ledger deployment.
 *
 * The browser cannot read local provider logs and Ledger does not yet run a
 * hosted publication API. This page therefore points to the one working flow:
 * install locally, run one guided command, inspect the exact signed payload,
 * then explicitly enroll through the GitHub-backed directory process.
 */

import { useState } from 'react';
import { LocalSnapshotPreview } from './LocalSnapshotPreview';
import { href } from '../lib/router';

type OS = 'mac' | 'linux' | 'windows';

const INSTALL: Record<OS, { label: string; command: string; script: string; next: string }> = {
  mac: {
    label: 'macOS',
    command: 'curl -fsSL https://ledger.imagineqira.com/install.sh | bash',
    script: '/install.sh',
    next: 'cd ~/TOKENS && npm run join',
  },
  linux: {
    label: 'Linux',
    command: 'curl -fsSL https://ledger.imagineqira.com/install.sh | bash',
    script: '/install.sh',
    next: 'cd ~/TOKENS && npm run join',
  },
  windows: {
    label: 'Windows',
    command: 'irm https://ledger.imagineqira.com/install.ps1 | iex',
    script: '/install.ps1',
    next: 'Set-Location "$HOME\\TOKENS"; npm run join',
  },
};

function Command({ children }: { children: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="command">
      <code>{children}</code>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(children).then(
            () => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            },
            () => setCopied(false),
          );
        }}
        aria-label={`Copy command: ${children}`}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

export function Join() {
  const [os, setOs] = useState<OS>(() => {
    const platform = typeof navigator === 'undefined' ? '' : navigator.platform.toLowerCase();
    if (platform.includes('win')) return 'windows';
    if (platform.includes('linux')) return 'linux';
    return 'mac';
  });
  const active = INSTALL[os];

  return (
    <section className="join" id="join">
      <header className="join-head">
        <p className="join-time">Local-first onboarding · explicit publication only</p>
        <h1>Add your profile</h1>
        <p className="lede">
          Install the collector, run one guided command, review the exact signed public payload, and then
          decide whether to request a directory listing. Nothing becomes public because you installed or scanned.
          Your Oort-owned Ledger account and public profile are separate: creating either one does not publish
          your local evidence automatically.
        </p>
      </header>

      <div className="jcard jcard-pad wizard-step">
        <h2>Optional: reserve your account handle</h2>
        <p className="jcard-sub">
          Connect your existing Oort identity to reserve and manage one Ledger handle. Oort account ownership
          does not read your provider logs or publish a profile.
        </p>
        <a className="btn btn-primary" href={href({ name: 'account' })}>Open your Ledger account</a>
      </div>

      <div className="jcard jcard-pad wizard-step">
        <h2>1. Install the collector</h2>
        <p className="jcard-sub">
          Requirements: Git and Node.js 22.5 or newer. The installer only downloads the open-source project
          and installs dependencies. It does not read logs or publish data.
        </p>

        <div className="os-tabs" role="tablist" aria-label="Operating system">
          {(Object.keys(INSTALL) as OS[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={os === key}
              className={`os-tab ${os === key ? 'is-active' : ''}`}
              onClick={() => setOs(key)}
            >
              {INSTALL[key].label}
            </button>
          ))}
        </div>

        <Command>{active.command}</Command>
        <p className="muted">
          Review the installer before running it:{' '}
          <a href={active.script} target="_blank" rel="noreferrer">
            {active.script}
          </a>
        </p>
      </div>

      <div className="jcard jcard-pad wizard-step">
        <h2>2. Measure your activity</h2>
        <Command>{active.next}</Command>
        <p className="jcard-sub">The local wizard handles the steps that previously required several commands:</p>
        <ol className="wizard-steps-list">
          <li>Create or update your public profile fields.</li>
          <li>Review detected local sources and authorize measurement. Other tools are available in detailed settings.</li>
          <li>Measure enabled sources into the private local ledger.</li>
          <li>Generate and sign the public snapshot on your device.</li>
          <li>Review a concise activity summary, with the full JSON available on request.</li>
          <li>Ask whether to continue to public directory enrollment.</li>
        </ol>
      </div>

      <LocalSnapshotPreview />

      <div className="jcard jcard-pad wizard-step">
        <h2>4. Optional: public directory enrollment</h2>
        <p>
          Your Ledger account is owned through Oort, while signed snapshots remain local-first and explicitly
          published. The production-safe enrollment route is currently the signed-snapshot GitHub flow; account
          creation alone never uploads local evidence.
        </p>
        <p>
          When you approve the final step, <code>npm run list-me</code> publishes only your signed snapshot to
          a repository you control and opens a pull request adding its URL to the Ledger member registry.
          Prompts, responses, source code, raw logs, paths, credentials, and private signing keys are not sent.
        </p>
        <p className="muted">
          GitHub CLI authentication is currently required for automatic enrollment. If publication fails, your local evidence remains available and you can retry. After listing, run <code>npm run unlist</code> to
          withdraw from public search. The historical registry change remains in public git history.
        </p>
      </div>

      <div className="jcard jcard-pad wizard-step">
        <h2>Existing installation</h2>
        <p>Update first, then run the new guided flow:</p>
        {os === 'windows' ? (
          <Command>Set-Location "$HOME\\TOKENS"; git pull --ff-only; npm ci; npm run join</Command>
        ) : (
          <Command>cd ~/TOKENS && git pull --ff-only && npm ci && npm run join</Command>
        )}
      </div>

      <section className="join-honest">
        <h3>What this does and does not establish</h3>
        <ul>
          <li>
            <strong>Local measurement.</strong> Enabled provider records are processed on your machine.
          </li>
          <li>
            <strong>Explicit publication.</strong> Scan does not equal publish. The directory decision is a
            separate question and bare Enter does not mean yes.
          </li>
          <li>
            <strong>Signature scope.</strong> A valid signature proves snapshot integrity and key control, not
            identity, expertise, authorship, permission, source honesty, or outcomes.
          </li>
          <li>
            <strong>No skill ranking.</strong> Token volume is an activity signal, not a score, pay formula, or
            measure of proficiency.
          </li>
        </ul>
        <p>
          <a href={href({ name: 'verify' })}>How verification works →</a>
        </p>
      </section>
    </section>
  );
}
