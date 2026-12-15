import { createElement, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { compactNumber, currency, dateTime, fullNumber, percent } from './lib/format';
import { MEASUREMENT_LABEL, PublicUsageSnapshot, QiraProjectScan, sampleSnapshot } from './lib/usage';
import { ProfileView } from './views/ProfileView';
import { ActivityDisclaimer } from './views/ActivityDisclaimer';
import { Directory } from './views/Directory';
import { TerminalDemo } from './views/TerminalDemo';
import { SiteTour } from './views/SiteTour';
import { Join } from './views/Join';
import { Member } from './views/Member';
import { Verify } from './views/Verify';
import { Employer } from './views/Employer';
import { Compare } from './views/Compare';
import { Claims } from './views/Claims';
import { Privacy } from './views/Privacy';
import { Terms } from './views/Terms';
import { Account } from './views/Account';
import { href, useRoute } from './lib/router';
import { safeUrl, linkProps } from './lib/safeUrl';
import { CAVEATS } from './lib/caveats';
import { verifySnapshotInBrowser } from './lib/verify';
import { loadKeyTrustMaterials } from './lib/keyTrust';

const dataUrl = `${import.meta.env.BASE_URL}data/latest.json`;

type Tone = 'default' | 'dark' | 'quiet';

function MetricCard(props: { label: string; value: string; detail?: string; tone?: Tone; evidence?: string }) {
  return (
    <article className={`metric metric--${props.tone ?? 'default'}`}>
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      {props.detail ? <small>{props.detail}</small> : null}
      {props.evidence ? <em className="evidence-tag">{props.evidence}</em> : null}
    </article>
  );
}

function MethodologyPanel({ snapshot }: { snapshot: PublicUsageSnapshot }) {
  const classes = snapshot.measurement?.classes ?? {};
  const families: Array<[string, string]> = [
    ['inputTokens', 'Input tokens'],
    ['outputTokens', 'Output tokens'],
    ['cacheReadTokens', 'Cache-read tokens'],
    ['totalTokens', 'Total tokens'],
    ['estimatedCostUsd', 'Estimated cost'],
  ];
  const rows = families.filter(([key]) => classes[key]);
  return (
    <section className="panel wide-panel" id="methodology">
      <div className="section-kicker"><span /> MEASUREMENT &amp; METHODOLOGY</div>
      <h2>What each number is — and is not.</h2>
      <p className="panel-copy">
        {snapshot.measurement?.note ??
          'Token counts are provider-reported usage accounting or deterministic sums of them; cost is a price-table estimate, not an invoice. Activity volume is not a measure of skill, productivity, or employability.'}
      </p>
      {rows.length ? (
        <div className="methodology-grid">
          {rows.map(([key, label]) => {
            const provenance = classes[key];
            return (
              <div className="methodology-row" key={key}>
                <div className="methodology-head">
                  <strong>{label}</strong>
                  <span className={`evidence-chip evidence-${provenance.measurementClass}`}>
                    {MEASUREMENT_LABEL[provenance.measurementClass]}
                  </span>
                </div>
                <small>{provenance.method}</small>
              </div>
            );
          })}
        </div>
      ) : null}
      <ul className="methodology-not">
        <li>Not a claim that token volume equals intelligence or expertise.</li>
        <li>Not a universal AI score.</li>
        <li>Estimated cost is never added into token totals.</li>
      </ul>
    </section>
  );
}

/**
 * Brand mark: ledger rows resolving into a verification check.
 *
 * Inline rather than an <img> so it inherits crisp rendering at any size and
 * needs no extra request. Mirrors public/favicon.svg — keep the two in sync.
 * Plain filled polygons only (no strokes, no nested transforms) so every
 * rasteriser produces the same shape.
 */
function LedgerMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="#0d1220" />
      <rect x="11" y="17" width="19" height="4.5" rx="2.25" fill="#8593ad" />
      <rect x="11" y="28" width="12" height="4.5" rx="2.25" fill="#66738d" />
      <rect x="11" y="39" width="16" height="4.5" rx="2.25" fill="#4d5a73" />
      <path d="M45.4,18.2 L54.6,25.8 L32.4,52.9 L18.8,39.2 L27.2,30.8 L31.6,35.1 Z" fill="#0d1220" />
      <path d="M47.3,19.8 L52.7,24.2 L32.3,49.2 L20.5,37.5 L25.5,32.5 L31.7,38.8 Z" fill="#22c55e" />
    </svg>
  );
}

function NetworkField() {
  return (
    <svg className="network-field" viewBox="0 0 1200 760" preserveAspectRatio="none" aria-hidden="true">
      <g opacity="0.42">
        <path d="M70 120 L180 190 L330 140 L470 210 L620 150 L760 230 L910 170 L1120 250" />
        <path d="M120 520 L260 430 L410 470 L560 380 L760 460 L910 360 L1110 420" />
        <path d="M250 80 L300 250 L210 410 L350 620" />
        <path d="M850 80 L820 240 L930 410 L880 650" />
        {[70,180,330,470,620,760,910,1120,120,260,410,560,1110,250,300,210,350,850,820,930,880].map((x, i) => (
          <circle key={`${x}-${i}`} cx={x} cy={[120,190,140,210,150,230,170,250,520,430,470,380,420,80,250,410,620,80,240,410,650][i]} r="3" />
        ))}
      </g>
    </svg>
  );
}

function CachePanel({ snapshot }: { snapshot: PublicUsageSnapshot }) {
  const cached = snapshot.totals.cachedTokens;
  const fresh = snapshot.totals.freshTokens;
  const total = snapshot.totals.totalTokens;
  const cachedWidth = total ? Math.max(0, Math.min(100, (cached / total) * 100)) : 0;

  return (
    <section className="panel wide-panel">
      <div className="section-kicker"><span /> CACHE RATIO</div>
      <h2>Separating reused context from fresh generation.</h2>
      <p className="panel-copy">Huge coding-agent totals are easy to misread. This view makes cache usage explicit so the dashboard reads as evidence, not hype.</p>
      <div className="ratio-track"><div style={{ width: `${cachedWidth}%` }} /></div>
      <div className="split-two">
        <div><span>Cached context</span><strong>{percent(cached, total)}</strong><small>{fullNumber(cached)} tokens</small></div>
        <div><span>Fresh input/output</span><strong>{percent(fresh, total)}</strong><small>{fullNumber(fresh)} tokens</small></div>
      </div>
    </section>
  );
}

function ProviderPanel({ snapshot }: { snapshot: PublicUsageSnapshot }) {
  const providers = useMemo(() => Object.values(snapshot.providers), [snapshot.providers]);
  return (
    <section className="panel">
      <div className="section-kicker"><span /> AGENT SOURCES</div>
      <h2>Agent sources (Claude, Codex, Grok, Kimi, …).</h2>
      <div className="rows">
        {providers.length ? providers.map((provider) => (
          <div className="data-row" key={provider.provider}>
            <div><strong>{provider.displayName}</strong><small>{provider.models.length ? provider.models.join(' · ') : 'model unknown'}</small></div>
            <div><strong>{compactNumber(provider.totalTokens)}</strong><small>{currency(provider.estimatedCostUsd)}</small></div>
          </div>
        )) : <p className="panel-copy">Provider data appears after the collector parses local ccusage output.</p>}
      </div>
    </section>
  );
}

function DailyChart({ snapshot }: { snapshot: PublicUsageSnapshot }) {
  const days = snapshot.daily.slice(-28);
  const max = Math.max(...days.map((day) => day.totalTokens), 1);
  return (
    <section className="panel full-panel">
      <div className="section-kicker"><span /> DAILY LEDGER</div>
      <h2>Recent agent workload.</h2>
      {days.length ? (
        <div className="bars">
          {days.map((day) => (
            <div className="bar-wrap" key={`${day.date}-${day.provider}`} title={`${day.date}: ${fullNumber(day.totalTokens)} tokens`}>
              <div className="bar" style={{ height: `${Math.max(4, (day.totalTokens / max) * 100)}%` }}><span style={{ height: `${day.totalTokens ? (day.freshTokens / day.totalTokens) * 100 : 0}%` }} /></div>
              <small>{day.date.slice(5)}</small>
            </div>
          ))}
        </div>
      ) : <p className="panel-copy">No daily records yet. Measure activity on your computer.</p>}
    </section>
  );
}

function ProjectScanner({ projects }: { projects: QiraProjectScan[] }) {
  const found = projects.filter((project) => project.found).length;
  const changed = projects.reduce((sum, project) => sum + (project.git?.changedFiles ?? 0), 0);
  const fileCount = projects.reduce((sum, project) => sum + Object.values(project.fileCounts ?? {}).reduce((a, b) => a + b, 0), 0);

  return (
    <section className="project-section" id="projects">
      <div className="tier-label"><span /> TIER 1 — ALLOWLISTED PROJECTS ONLY</div>
      <div className="section-title-row project-title-row">
        <div>
          <h2>Qira project matrix.</h2>
          <p>One clean grid for the allowlisted Qira repos. The scanner reports state, stack, scripts, file surface, and git signal without publishing local paths.</p>
        </div>
        <div className="scanner-summary" aria-label="Qira scanner summary">
          <div><strong>{found}/{projects.length}</strong><span>found</span></div>
          <div><strong>{changed}</strong><span>changed files</span></div>
          <div><strong>{fileCount}</strong><span>indexed files</span></div>
        </div>
      </div>
      <div className="project-matrix">
        {projects.map((project, index) => <ProjectCard key={project.name} project={project} index={index + 1} />)}
      </div>
    </section>
  );
}

function shortText(value: string | null | undefined, max = 22) {
  if (!value) return null;
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function totalFiles(project: QiraProjectScan) {
  return Object.values(project.fileCounts ?? {}).reduce((sum, count) => sum + count, 0);
}

function ProjectCard({ project, index }: { project: QiraProjectScan; index: number }) {
  const counts = Object.entries(project.fileCounts ?? {}).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const branch = shortText(project.git?.branch, 24);
  const commit = shortText(project.git?.commit, 12);
  const changed = typeof project.git?.changedFiles === 'number' ? project.git.changedFiles : null;
  const files = totalFiles(project);
  const modified = project.lastModified ? new Date(project.lastModified).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null;

  return (
    <article className={`project-card ${project.found ? 'is-found' : 'is-missing'}`}>
      <div className="project-index">{String(index).padStart(2, '0')}</div>
      <div className="project-head">
        <div>
          <strong>{project.name}</strong>
          <span>{project.category} · {project.status}</span>
        </div>
        <b>{project.found ? 'FOUND' : 'WAITING'}</b>
      </div>
      <p>{project.description}</p>
      <div className="project-diagnostics">
        {branch ? <div><span>branch</span><strong>{branch}</strong></div> : null}
        {commit ? <div><span>commit</span><strong>{commit}</strong></div> : null}
        {changed !== null ? <div><span>changes</span><strong>{changed}</strong></div> : null}
        {files ? <div><span>files</span><strong>{files}</strong></div> : null}
        {modified ? <div><span>modified</span><strong>{modified}</strong></div> : null}
      </div>
      <div className="project-links">
        {(() => {
          const safe = safeUrl(project.publicUrl);
          return safe ? <a href={safe.href} {...linkProps(safe)}>public surface</a> : null;
        })()}
        {!project.found ? <span>map local path</span> : null}
      </div>
      {project.stack.length ? <div className="tag-row">{project.stack.slice(0, 6).map((item) => <span key={item}>{item}</span>)}</div> : null}
      {counts.length ? <div className="count-row">{counts.map(([kind, count]) => <span key={kind}>{kind}: {count}</span>)}</div> : null}
      {project.scripts.length ? <small>scripts: {project.scripts.slice(0, 8).join(' · ')}</small> : <small>{project.found ? 'No package scripts detected.' : 'Waiting for local scanner mapping.'}</small>}
    </article>
  );
}

function VerificationPanel({ snapshot }: { snapshot: PublicUsageSnapshot }) {
  return (
    <section className="panel">
      <div className="section-kicker"><span /> PROOF LAYER</div>
      <h2>Sanitized snapshot.</h2>
      <dl className="proof-list">
        <div><dt>Generated</dt><dd>{dateTime(snapshot.generatedAt)}</dd></div>
        <div><dt>Source</dt><dd>{snapshot.source}</dd></div>
        <div><dt>Schema</dt><dd>{snapshot.verification.schemaVersion}</dd></div>
        <div><dt>Snapshot hash</dt><dd>{snapshot.verification.snapshotSha256 ?? 'pending local collector'}</dd></div>
        <div><dt>Raw logs</dt><dd>{snapshot.verification.rawLogsPublished ? 'published' : 'withheld'}</dd></div>
        <div><dt>Hash proves</dt><dd>{snapshot.verification.proves ?? 'The public snapshot is intact; it does not prove the private source logs were immutable.'}</dd></div>
      </dl>
    </section>
  );
}

function ScannerPanel({ snapshot }: { snapshot: PublicUsageSnapshot }) {
  return (
    <section className="panel">
      <div className="section-kicker"><span /> LOCAL SCANNER</div>
      <h2>More than token totals.</h2>
      <p className="panel-copy">The collector inspects an allowlist of Qira repositories for stack, scripts, git state, file counts, and modification signal while refusing to publish local paths.</p>
      <div className="split-two compact">
        <div><span>Roots checked</span><strong>{snapshot.scanner?.rootsChecked ?? 0}</strong></div>
        <div><span>Projects found</span><strong>{snapshot.scanner?.foundProjects ?? 0}</strong></div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="band how" id="technical-how">
      <div className="band-head">
        <div className="section-kicker"><span /> HOW IT WORKS</div>
        <h2>Three steps. Nothing leaves your machine you didn&apos;t choose.</h2>
      </div>
      <ol className="how-steps">
        <li>
          <span className="how-num">1</span>
          <h3>Measure locally</h3>
          <p>You install a small open-source program — the <strong>collector</strong> — which reads the usage records supported AI agents already write on your machine and counts tokens into a private local ledger. Raw prompt and code content is excluded from published records.</p>
        </li>
        <li>
          <span className="how-num">2</span>
          <h3>Sign on your device</h3>
          <p>The collector writes your totals to a single file — your <strong>snapshot</strong> — and signs it with a key generated on your own machine and kept locally using the available device key storage. The private key never leaves the device, and the signature is what makes the numbers tamper-evident.</p>
        </li>
        <li>
          <span className="how-num">3</span>
          <h3>Preview, then publish</h3>
          <p>
            You see the exact public payload, then choose: publish through Ledger, register a self-hosted
            snapshot, or keep everything private. A signature makes the bytes tamper-evident — it does not
            prove the underlying logs were honest.
          </p>
        </li>
      </ol>
      <div className="band-cta">
        <a className="cta" href={href({ name: 'member', handle: 'bryan' })}>Example profile →</a>
        <a className="ghost" href={href({ name: 'verify' })}>How signatures work</a>
        <a className="ghost" href={href({ name: 'join' })}>Join</a>
      </div>
    </section>
  );
}

function WhyDifferent() {
  const points = [
    { t: 'Claim-bounded evidence', d: 'Every signal carries provenance, allowed claims, excluded claims, and limitations — never a generic “verified expert” badge.' },
    { t: 'Measured, not self-reported', d: 'Token counts come from provider usage accounting in local logs — activity evidence, not a number you type in as skill.' },
    { t: 'Private by construction', d: 'Publication constructs a new allowlisted object. Unknown fields fail closed. Prompts, code, and paths never leave the machine.' },
    { t: 'Device-signed, browser-checked', d: 'Snapshots are sealed with a local device key. Visitors re-check integrity in their own browser. Integrity is not source honesty.' },
  ];
  return (
    <section className="band why" id="why">
      <div className="band-head">
        <div className="section-kicker"><span /> WHY IT&apos;S DIFFERENT</div>
        <h2>A record built to survive scrutiny.</h2>
      </div>
      <div className="why-grid">
        {points.map((p) => (
          <div key={p.t} className="why-card">
            <h3>{p.t}</h3>
            <p>{p.d}</p>
          </div>
        ))}
      </div>
      <p className="why-honest">
        {CAVEATS.signatureProves} {CAVEATS.signatureNotHonesty} Account login is not identity verification.
        Token volume is never treated as expertise, rank, or compensation.
      </p>
    </section>
  );
}

function ValueForBoth() {
  return (
    <section className="value-both" id="value">
      <div className="section-kicker"><span /> WHAT EACH SIDE GETS</div>
      <div className="value-grid">
        <div className="value-col">
          <h3>If you do AI-assisted work</h3>
          <ul>
            <li><strong>Free to use.</strong> Run the collector, publish a profile, keep hosting your own data.</li>
            <li><strong>Portable evidence</strong> of what you built and how you work — not just claims on a résumé.</li>
            <li><strong>You control everything:</strong> what's read, what's published per field, and one command to export or delete.</li>
            <li><strong>Opportunities come to you</strong> — evaluations, research, beta programs, contract work — via your contact action.</li>
            <li><strong>You are never paid by token volume.</strong> That would reward waste. Efficiency and outcomes are what matter.</li>
          </ul>
          <a className="cta cta-sm" href={href({ name: 'join' })}>Get Ledger →</a>
        </div>
        <div className="value-col">
          <h3>If you hire or recruit</h3>
          <ul>
            <li><strong>See evidence, not adjectives:</strong> tools and models used, duration and consistency, connected repos and deployments.</li>
            <li><strong>Signed and browser-verifiable</strong> — you don't have to trust us or the candidate.</li>
            <li><strong>An explicit evidence ladder</strong> tells you exactly how strong each claim is.</li>
            <li><strong>Availability and terms up front:</strong> engagement type, compensation, work arrangement, time zone.</li>
            <li><strong>Activity volume is behind a click,</strong> so a big number is never mistaken for capability.</li>
          </ul>
          <a className="cta cta-sm" href={href({ name: 'employer' })}>Find people →</a>
        </div>
      </div>
    </section>
  );
}

/**
 * Compact preview of the operator's real, signed profile.
 *
 * The full ProfileView used to render inline here — 2,277px of it, on a page
 * already 9,700px long. The point of this section is "this is real, not a
 * mockup", which a summary card makes just as well while sending people to the
 * actual verifiable profile.
 */
function ExampleProfileCard({ snapshot, verified }: { snapshot: PublicUsageSnapshot; verified: boolean }) {
  const profile = snapshot.profile!;
  const a = profile.activity;
  const stats: Array<[string, string]> = [
    ['Active AI-work days', String(a.activeDays)],
    ['Tools', a.toolsUsed.join(' · ') || '—'],
    ['Projects observed', String(a.projectsActive)],
    ['Work artifacts', String(profile.work.totalArtifacts)],
  ];
  return (
    <section className="example-card">
      <div className="example-card-head">
        <span className="member-avatar" aria-hidden="true">
          {profile.identity.displayName.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('')}
        </span>
        <div>
          <strong>{profile.identity.displayName}</strong>
          <span>{profile.identity.headline}</span>
        </div>
        <span className={verified?"sig sig-valid":"sig"}><span aria-hidden="true" className="sig-dot" />{verified?"Signature verified":"Open profile to verify"}</span>
      </div>
      <dl className="example-card-stats">
        {stats.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <div className="example-card-actions">
        <a className="cta cta-sm" href={href({ name: 'member', handle: 'bryan' })}>Open the full profile →</a>
        <a href="./data/latest.json" target="_blank" rel="noopener noreferrer">Read the raw snapshot</a>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <div className="brand"><LedgerMark /> <span>LEDGER</span></div>
          <p>Private AI activity records, with optional public profiles.</p>
        </div>
        <nav className="footer-cols" aria-label="Footer">
          <div>
            <h3>Product</h3>
            <a href={href({ name: 'directory' })}>People</a>
            <a href={href({ name: 'join' })}>Get Ledger</a>
            <a href={href({ name: 'verify' })}>Verification</a>
            <a href={href({ name: 'employer' })}>For employers</a>
            <a href={href({ name: 'compare' })}>Compare profiles</a>
          </div>
          <div>
            <h3>Open source</h3>
            <a href="https://github.com/TheArtOfSound/TOKENS" target="_blank" rel="noopener noreferrer">Repository</a>
            <a href="https://github.com/TheArtOfSound/TOKENS/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">MIT License</a>
            <a href="./data/latest.json" target="_blank" rel="noopener noreferrer">Inspect a snapshot</a>
          </div>
          <div>
            <h3>Trust</h3>
            <a href={href({ name: 'claims' })}>What evidence proves</a>
            <a href={href({ name: 'privacy' })}>Privacy</a>
            <a href={href({ name: 'terms' })}>Terms</a>
            <a href="https://github.com/TheArtOfSound/TOKENS/blob/main/SECURITY.md" target="_blank" rel="noopener noreferrer">Security policy</a>
          </div>
          <div>
            <h3>Qira</h3>
            <a href="https://imagineqira.com" target="_blank" rel="noopener noreferrer">imagineqira.com</a>
          </div>
        </nav>
      </div>
      <div className="footer-legal">
        <span>© {new Date().getFullYear()} Qira LLC</span>
        <span>No account needed for local measurement.</span>
        <span>{CAVEATS.volume}</span>
      </div>
    </footer>
  );
}

const NAV_LINKS: Array<{ route: Parameters<typeof href>[0]; label: string }> = [
  { route: { name: 'directory' }, label: 'People' },
  { route: { name: 'employer' }, label: 'For employers' },
  { route: { name: 'privacy' }, label: 'Privacy' },
];

function SiteHeader({ routeName }: { routeName: string }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const menuWasOpen = useRef(false);

  // Close the drawer on route change and Escape; lock body scroll while open.
  useEffect(() => {
    setMenuOpen(false);
  }, [routeName]);

  useEffect(() => {
    document.body.classList.toggle('ledger-menu-open', menuOpen);
    if (!menuOpen) {
      if (menuWasOpen.current) menuToggle.current?.focus();
      menuWasOpen.current = false;
      return () => document.body.classList.remove('ledger-menu-open');
    }
    menuWasOpen.current = true;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      document.body.classList.remove('ledger-menu-open');
    };
  }, [menuOpen]);

  const mobileMenu = (
    <>
      <button
        type="button"
        className="menu-backdrop"
        tabIndex={menuOpen ? 0 : -1}
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
      >
        <span className="visually-hidden">Close menu</span>
      </button>
      <nav
        id="mobile-nav"
        className="mobile-nav"
        aria-label="Mobile"
        aria-hidden={!menuOpen}
      >
        <div className="mobile-nav-head">
          <strong>Menu</strong>
          <button type="button" className="mobile-nav-close" onClick={() => setMenuOpen(false)}>
            <span aria-hidden="true">&times;</span>
            <span className="visually-hidden">Close menu</span>
          </button>
        </div>
        {NAV_LINKS.map(({ route, label }) => (
          <a
            key={route.name}
            href={href(route)}
            aria-current={routeName === route.name ? 'page' : undefined}
            onClick={() => setMenuOpen(false)}
          >
            {label}
          </a>
        ))}
        <div className="mobile-nav-actions">
          <a href="https://imagineqira.com/workspace/" onClick={() => setMenuOpen(false)}>Return to Qira Workspace</a>
          <a className="account-link" href={href({ name: 'account' })} onClick={() => setMenuOpen(false)}>
            Your Ledger account
          </a>
          <a className="nav-button" href={href({ name: 'join' })} onClick={() => setMenuOpen(false)}>
            Get Ledger
          </a>
        </div>
      </nav>
    </>
  );

  return (
    <>
    <header className={`topbar customer-topbar ${menuOpen ? 'is-menu-open' : ''}`}>
      <a className="brand" href={href({ name: 'home' })}><LedgerMark /> <span>LEDGER</span></a>


      <nav className="desktop-nav" aria-label="Primary">
        {NAV_LINKS.map(({ route, label }) => (
          <a
            key={route.name}
            href={href(route)}
            aria-current={routeName === route.name ? 'page' : undefined}
          >
            {label}
          </a>
        ))}
        <a className="account-link" href={href({ name: 'account' })} aria-current={routeName === 'account' ? 'page' : undefined}>Account</a>
        <a className="nav-button" href={href({ name: 'join' })}>Get Ledger</a>
      </nav>

      <div className="qira-apps-chrome" aria-label="Qira Apps">
        <a className="qira-home-link" href="https://imagineqira.com/" title="Qira company site">Qira</a>
        {createElement('qira-product-launcher', { 'current-product': 'ledger', theme: 'light' })}
      </div>

      <button
        type="button"
        className="menu-toggle"
        ref={menuToggle}
        aria-expanded={menuOpen}
        aria-controls="mobile-nav"
        onClick={() => setMenuOpen((o) => !o)}
      >
        <span className="visually-hidden">{menuOpen ? 'Close menu' : 'Open menu'}</span>
        <span className="menu-toggle-bars" aria-hidden="true">
          <i /><i /><i />
        </span>
      </button>
    </header>
    {typeof document !== 'undefined' ? createPortal(mobileMenu, document.body) : null}
    </>
  );
}

export default function App() {
  const route = useRoute();
  // Grey page + white cards is the job-site convention; set once at the root.
  useEffect(() => { document.body.classList.add('jobsite'); }, []);
  const [snapshot, setSnapshot] = useState<PublicUsageSnapshot>(sampleSnapshot);
  const [loadState, setLoadState] = useState<'loading' | 'loaded' | 'fallback'>('loading');

  useEffect(() => {
    let cancelled = false;
    fetch(dataUrl, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load ${dataUrl}`);
        return res.json() as Promise<PublicUsageSnapshot>;
      })
      .then((data) => {
        if (!cancelled) {
          setSnapshot(data);
          setLoadState('loaded');
        }
      })
      .catch(() => { if (!cancelled) setLoadState('fallback'); });
    return () => { cancelled = true; };
  }, []);

  const [verified,setVerified]=useState(false);
  useEffect(()=>{
    let active=true;
    setVerified(false);
    if(loadState==='loaded'&&!snapshot.isSampleData)void loadKeyTrustMaterials().then(trust=>verifySnapshotInBrowser(snapshot as unknown as Record<string,unknown>,trust.revokedKeyIds,trust.history)).then(result=>{if(active)setVerified(result.state==='valid');}).catch(()=>{});
    return()=>{active=false;};
  },[snapshot,loadState]);
  const showExample=loadState==='loaded'&&!snapshot.isSampleData;
  const largestDay = snapshot.daily.reduce((max, day) => (day.totalTokens > max.totalTokens ? day : max), snapshot.daily[0]);
  const qiraProjects = snapshot.qiraProjects ?? sampleSnapshot.qiraProjects ?? [];
  const showMobileCta = route.name === 'home' || route.name === 'directory' || route.name === 'employer';

  return (
    <>
      {/* Lets keyboard users bypass the nav; the first thing Tab reaches. */}
      <a className="skip-link" href="#top">Skip to main content</a>
      {route.name!=='home'&&<NetworkField />}
      <SiteHeader routeName={route.name} />
      <nav className="qira-location-trail" aria-label="Page location" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', width: 'min(1120px, calc(100% - 28px))', margin: '12px auto 0', fontSize: '12px', lineHeight: 1.5 }}>
        <a href="https://imagineqira.com/workspace/" style={{ color: '#086d66', textDecoration: 'underline', textUnderlineOffset: '3px' }}>Workspace</a>
        <span aria-hidden="true">/</span>
        {route.name === 'home' ? <span aria-current="page">Ledger</span> : <>
          <a href={href({ name: 'home' })} style={{ color: '#086d66', textDecoration: 'underline', textUnderlineOffset: '3px' }}>Ledger</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{{ directory: 'People', member: 'Profile', join: 'Get Ledger', account: 'Ledger account', verify: 'Verification', employer: 'For employers', compare: 'Compare profiles', claims: 'Evidence', privacy: 'Privacy', terms: 'Terms' }[route.name]}</span>
        </>}
      </nav>

      <main id="top" className={route.name==='home'?'customer-home':undefined}>
      {route.name === 'directory' && <Directory />}
      {route.name === 'employer' && <Employer />}
      {route.name === 'compare' && <Compare />}
      {route.name === 'claims' && <Claims />}
      {route.name === 'privacy' && <Privacy />}
      {route.name === 'terms' && <Terms />}
      {route.name === 'join' && <Join />}
      {route.name === 'account' && <Account />}
      {route.name === 'verify' && <Verify />}
      {route.name === 'member' && <Member handle={route.handle} />}

      {route.name === 'home' && (
        <>
        <section className="customer-hero">
          <div className="customer-hero-copy">
            <p className="customer-kicker">LEDGER / DESKTOP</p>
            <h1>Know how you work with AI.</h1>
            <p>One private record of your AI activity. See the tools you use, your active days and usage over time. Share a profile only when you want to.</p>
            <div className="customer-actions"><a className="btn btn-primary" href={href({ name: 'join' })}>Download Ledger</a><a className="customer-text-link" href={href({ name: 'member', handle: 'bryan' })}>See an example →</a></div>
            <p className="customer-meta">Free desktop beta · Windows, Mac &amp; Linux · No account needed to measure</p>
          </div>
          <aside className="customer-preview" aria-label="Illustration of the private activity view">
            <div className="preview-top"><span><LedgerMark /> Ledger</span><span className="preview-local">Private on this device</span></div>
            <div className="preview-body"><span className="customer-kicker">YOUR ACTIVITY</span><h2>Everything in one place.</h2><div className="preview-stats"><div><small>Active days</small><strong>—</strong></div><div><small>AI tools</small><strong>—</strong></div></div>
            <div className="preview-track"><span/><span/><span/><span/><span/><span/><span/></div><p>Choose your sources to see your own activity.</p><div className="preview-seal">Your data stays local until you choose to publish.</div></div>
            <span className="preview-caption">Illustration · not live user data</span>
          </aside>
        </section>
        <section className="customer-steps" id="how" aria-label="Getting started">
          <article><span>01</span><h2>Install</h2><p>Choose your computer and open Ledger.</p></article>
          <article><span>02</span><h2>Measure</h2><p>Approve your AI tools. See your activity privately.</p></article>
          <article><span>03</span><h2>Keep or share</h2><p>Keep your record on your device, or publish a signed profile.</p></article>
        </section>
        <section className="customer-example" id="example">
          <div><p className="customer-kicker">OPTIONAL PUBLIC PROFILE</p><h2>Share your work on your terms.</h2><p>Your signed profile can show your activity and work evidence. A signature confirms record integrity, not skill, identity or source honesty.</p><a className="customer-text-link" href={href({ name: 'directory' })}>Browse public profiles →</a></div>
          {showExample&&snapshot.profile ? <ExampleProfileCard snapshot={snapshot} verified={verified} /> : <div className="customer-example-empty"><p role="status">{loadState==='loading'?'Loading the example…':'The example summary is unavailable.'}</p><a href={href({ name: 'member', handle: 'bryan' })}>Open the published profile</a></div>}
        </section>
        <section className="customer-bottom"><div><h2>Start with your own activity.</h2><p>No GitHub account, terminal setup or public listing required.</p></div><a className="btn btn-primary" href={href({ name: 'join' })}>Get Ledger</a></section>
        <details className="home-deep customer-advanced"><summary><span>Technical details and original developer demo</span><small>Methodology, research, recruiting and historical activity records</small></summary><HowItWorks /><WhyDifferent /><ValueForBoth /><TerminalDemo /><SiteTour />
        {showExample&&<>

        {/*
          These are the operator's own dashboards. They're real and worth keeping
          — methodology especially — but ~4,700px of one person's telemetry does
          not belong on the default path of a marketing page. Collapsed by
          default, one click for anyone who wants the depth.
        */}
        <details className="home-deep" id="scanner">
          <summary>
            <span>Explore the underlying data</span>
            <small>Methodology, cache ratio, provider split, daily ledger, verification, and the local project scan</small>
          </summary>
          <div className="panel-grid">
            <CachePanel snapshot={snapshot} />
            <ProviderPanel snapshot={snapshot} />
            <ScannerPanel snapshot={snapshot} />
            <MethodologyPanel snapshot={snapshot} />
            <VerificationPanel snapshot={snapshot} />
            <DailyChart snapshot={snapshot} />
          </div>
        </details>

        {/* Raw activity totals come LAST and are explicitly not a score. */}
        <section className="activity-details" id="activity-details">
          <div className="section-kicker"><span /> ACTIVITY DETAILS</div>
          <h2>Activity details — resource usage, not rank</h2>
          <ActivityDisclaimer />
          <div className="metrics-grid">
            <MetricCard
              label="Total tokens (sum)"
              value={compactNumber(snapshot.totals.totalTokens)}
              detail={`${fullNumber(snapshot.totals.totalTokens)} — not a skill score`}
              tone="quiet"
              evidence="derived"
            />
            <MetricCard
              label="Fresh input"
              value={compactNumber(snapshot.totals.inputTokens)}
              detail="provider-reported"
              evidence="provider-reported"
            />
            <MetricCard
              label="Output tokens"
              value={compactNumber(snapshot.totals.outputTokens)}
              detail="provider-reported"
              evidence="provider-reported"
            />
            <MetricCard
              label="Cached context"
              value={compactNumber(snapshot.totals.cachedTokens)}
              detail={`${percent(snapshot.totals.cachedTokens, snapshot.totals.totalTokens)} of total`}
              evidence="provider-reported"
            />
            <MetricCard
              label="Estimated cost"
              value={currency(snapshot.totals.estimatedCostUsd)}
              detail="price-table estimate, not an invoice"
              evidence="estimated"
            />
            <MetricCard
              label="Active AI-work days"
              value={snapshot.profile ? String(snapshot.profile.activity.activeDays) : '—'}
              detail={
                snapshot.profile
                  ? `${snapshot.profile.activity.activeDaysLast30} in last 30 · streak ${snapshot.profile.activity.currentStreakDays}`
                  : 'from collector'
              }
              tone="dark"
              evidence="collector-observed"
            />
          </div>
          <p className="muted activity-busiest">
            Peak day volume (context only):{' '}
            {largestDay
              ? `${compactNumber(largestDay.totalTokens)} on ${largestDay.date} — still not proficiency.`
              : '—'}{' '}
            Projects in local allowlist scan: {qiraProjects.length}.
          </p>
        </section>
  
        {/* The operator's local project scan: also real, also 2,300px. Same treatment. */}
        <details className="home-deep">
          <summary>
            <span>Projects observed on the operator's machine</span>
            <small>What the collector saw locally — stack, git state, and file counts per allowlisted project</small>
          </summary>
          <ProjectScanner projects={qiraProjects} />
        </details>
  
        {snapshot.warnings.length ? <section className="panel warnings"><div className="section-kicker"><span /> SAFE WARNINGS</div><ul>{snapshot.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></section> : null}
        </>}
        </details>
        </>
      )}
      </main>
      <SiteFooter />

      {/* Thumb-friendly primary action on small screens. Hidden on join (already the goal). */}
      {showMobileCta ? (
        <div className="mobile-cta-bar" role="region" aria-label="Quick actions">
          <a className="btn btn-primary" href={href({ name: 'join' })}>Get Ledger</a>
          <a className="btn btn-secondary" href={href({ name: 'directory' })}>Browse people</a>
        </div>
      ) : null}
    </>
  );
}
