#!/usr/bin/env node
/**
 * One-command local onboarding for Ledger.
 *
 * This is the production-safe path while Ledger remains a static site:
 *   profile setup -> explicit source consent -> local ingest -> sign -> preview
 *   -> optional GitHub-backed directory enrollment.
 *
 * Nothing is uploaded by this script. The final `list-me` step opens a GitHub
 * pull request from the user's account and publishes only the signed snapshot.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import {
  loadConsent,
  saveConsentOrThrow,
  SOURCE_DISCLOSURES,
  type SourceKey,
} from './lib/consent';
import { runNpmScript } from './lib/runNpmScript';

const ROOT = process.cwd();
const PROFILE_DIR = path.join(ROOT, 'profile');
const PROFILE_FILE = path.join(PROFILE_DIR, 'profile.json');
const SNAPSHOT_FILE = path.join(ROOT, 'public', 'data', 'latest.json');

interface Profile {
  displayName?: string;
  handle?: string;
  headline?: string;
  pronouns?: string | null;
  location?: string | null;
  bio?: string | null;
  availability?: string | null;
  workCategories?: string[];
  openTo?: string[];
  links?: Array<{ label: string; url: string }>;
  identityProofs?: unknown[];
  snapshotUrl?: string;
}

function readProfile(): Profile {
  if (!existsSync(PROFILE_FILE)) return {};
  try {
    return JSON.parse(readFileSync(PROFILE_FILE, 'utf8')) as Profile;
  } catch {
    throw new Error(`Could not parse ${PROFILE_FILE}. Fix or remove it, then run npm run join again.`);
  }
}

function deriveHandle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 39);
}

function csv(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function ask(
  rl: ReturnType<typeof createInterface>,
  label: string,
  current = '',
  required = false,
): Promise<string> {
  while (true) {
    const suffix = current ? ` [${current}]` : '';
    const answer = (await rl.question(`${label}${suffix}: `)).trim();
    const value = answer || current;
    if (!required || value) return value;
    console.log('  Required.');
  }
}

async function yesNo(
  rl: ReturnType<typeof createInterface>,
  label: string,
  defaultYes: boolean,
): Promise<boolean> {
  const hint = defaultYes ? 'Y/n' : 'y/N';
  const answer = (await rl.question(`${label} [${hint}]: `)).trim().toLowerCase();
  if (!answer) return defaultYes;
  return answer === 'y' || answer === 'yes';
}

async function configureProfile(rl: ReturnType<typeof createInterface>): Promise<Profile> {
  const existing = readProfile();
  console.log('\nProfile fields are self-submitted. Use city-level location only.');

  const displayName = await ask(rl, 'Display name or pseudonym', existing.displayName ?? '', true);
  let handle = '';
  while (!/^[a-z0-9][a-z0-9-]{1,38}$/.test(handle)) {
    handle = deriveHandle(await ask(rl, 'Public handle', existing.handle ?? deriveHandle(displayName), true));
    if (!/^[a-z0-9][a-z0-9-]{1,38}$/.test(handle)) console.log('Use 2–39 letters, numbers or hyphens.');
  }

  const profile: Profile = {
    ...existing,
    displayName,
    handle,
    headline: existing.headline || 'AI activity record',
  };

  if (await yesNo(rl, 'Add optional profile details now?', false)) {
    profile.headline = await ask(rl, 'Headline', profile.headline, true);
    profile.location = (await ask(rl, 'City-level location', existing.location ?? '')) || null;
    profile.bio = (await ask(rl, 'Short bio', existing.bio ?? '')) || null;
    profile.availability = (await ask(rl, 'Availability', existing.availability ?? '')) || null;
    profile.workCategories = csv(await ask(rl, 'Work categories', existing.workCategories?.join(', ') ?? ''));
    profile.openTo = csv(await ask(rl, 'Open to', existing.openTo?.join(', ') ?? ''));
    let linkUrl = await ask(rl, 'Website (optional)', existing.links?.[0]?.url ?? '');
    while (linkUrl) {
      try {
        const url = new URL(linkUrl.includes('://') ? linkUrl : 'https://' + linkUrl);
        if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) throw new Error('Invalid');
        const linkLabel = await ask(rl, 'Website label', existing.links?.[0]?.label ?? 'Website', true);
        profile.links = [{ label: linkLabel, url: url.href }, ...(existing.links?.slice(1) ?? [])];
        break;
      } catch {
        console.log('Enter a valid HTTPS website, or press Enter to skip.');
        linkUrl = await ask(rl, 'Website (optional)');
      }
    }
  }

  mkdirSync(PROFILE_DIR, { recursive: true });
  writeFileSync(PROFILE_FILE, `${JSON.stringify(profile, null, 2)}\n`);
  console.log(`\nSaved ${PROFILE_FILE}`);
  return profile;
}

async function configureSources(rl: ReturnType<typeof createInterface>): Promise<void> {
  const loaded = loadConsent();
  const config = loaded.config;
  const needsConsent = loaded.created || config.createdBy !== 'user';
  if (needsConsent) {
    for (const source of SOURCE_DISCLOSURES) if (source.key !== 'imported') config.sources[source.key] = false;
    saveConsentOrThrow(config);
  }

  // Detect only known directory presence, not log contents, before consent.
  // Other providers remain available through the detailed source settings.
  const home = homedir();
  const roots: Partial<Record<SourceKey, string[]>> = {
    claude: [path.join(home, '.claude', 'projects')],
    codex: [path.join(home, '.codex', 'sessions')],
    grok: [process.env.TOKENS_GROK_DIR || path.join(home, '.grok', 'sessions')],
    kimi: [...(process.env.TOKENS_KIMI_DIR || process.env.KIMI_DATA_DIR || '').split(',').map(s => s.trim()).filter(Boolean), path.join(home, '.kimi', 'sessions'), path.join(home, '.kimi-code', 'sessions')],
  };
  const detected = SOURCE_DISCLOSURES.filter((s): s is typeof s & { key: SourceKey } => s.key !== 'imported' && Boolean(roots[s.key]?.some(p => existsSync(p))));
  const active = SOURCE_DISCLOSURES.filter(s => s.key !== 'imported' && config.sources[s.key]);
  console.log('\nActivity sources (no log contents have been read yet).');
  console.log('Detected local folders: ' + (detected.map(s => s.name).join(', ') || 'none'));
  console.log('Collection extracts usage metadata and keyed hashes, not conversation content for publication.');
  console.log('Detailed source settings include all read paths, extracted fields and network behavior.');
  const detailed = await yesNo(rl, 'Review individual source permissions?', false);
  if (detailed) {
    for (const source of SOURCE_DISCLOSURES) {
      if (source.key === 'imported') continue;
      console.log(`\n${source.name}\n  Reads: ${source.directories.join(', ')}\n  Extracts: ${source.extracts.join(', ')}\n  Discards: ${source.discards.join('; ')}\n  Network: ${source.networkAccess}`);
      const key = source.key as SourceKey;
      config.sources[key] = await yesNo(rl, `Enable ${source.name}?`, !needsConsent && Boolean(config.sources[key]));
    }
  } else if (needsConsent) {
    for (const source of SOURCE_DISCLOSURES) {
      if (source.key !== 'imported') config.sources[source.key] = false;
    }
    if (detected.length) {
      for (const source of detected) {
        console.log(`  ${source.name}: ${source.directories.join(', ')}`);
      }
      if (await yesNo(rl, 'Allow measurement of these detected tools only?', false)) {
        for (const source of detected) config.sources[source.key] = true;
      }
    }
  } else {
    console.log('Keeping saved permissions: ' + (active.map(s => s.name).join(', ') || 'none'));
  }


  config.createdBy = 'user';
  config.fields.qiraProjects = config.sources.projectScan;
  saveConsentOrThrow(config);
  console.log('\nConsent choices saved locally. Nothing has been published.');
}

async function main(): Promise<void> {
  if (!input.isTTY || !output.isTTY) {
    console.error('npm run join requires an interactive terminal.');
    process.exit(1);
  }
  if (process.env.LEDGER_BUNDLED !== '1' && !existsSync(path.join(ROOT, 'package.json'))) {
    console.error('Run this command from the TOKENS directory.');
    process.exit(1);
  }

  const rl = createInterface({ input, output });
  try {
    console.log('\nLedger local onboarding');
    console.log('Nothing becomes public because you run this wizard.');
    console.log('The final directory step is separate and asks for explicit consent.');

    const profile = await configureProfile(rl);
    await configureSources(rl);

    const { config } = loadConsent();
    const hasSource = SOURCE_DISCLOSURES.some(s => s.key !== 'imported' && s.key !== 'projectScan' && config.sources[s.key]);
    const scan = hasSource && await yesNo(rl, '\nMeasure and sign local activity now?', true);
    if (!scan) {
      console.log('\nSaved. Run these later:');
      console.log('  npm run ingest');
      console.log('  npm run collect');
      console.log('  npm run consent:preview');
      console.log('  npm run list-me');
      return;
    }

    rl.pause();
    runNpmScript('collect', [], ROOT);
    rl.resume();

    if (!existsSync(SNAPSHOT_FILE)) {
      throw new Error(`Collection completed without creating ${SNAPSHOT_FILE}.`);
    }

    console.log(`\nSigned snapshot ready for @${profile.handle}.`);
    const snapshot = JSON.parse(readFileSync(SNAPSHOT_FILE, 'utf8')) as {
      totals?: { totalTokens?: number };
      providers?: Record<string, unknown>;
      profile?: { activity?: { activeDays?: number } };
      warnings?: unknown[];
    };
    console.log('  Reported tokens: ' + (snapshot.totals?.totalTokens?.toLocaleString() ?? 'unavailable'));
    console.log('  Active days: ' + (snapshot.profile?.activity?.activeDays ?? 'unavailable'));
    console.log('  Providers: ' + (Object.keys(snapshot.providers ?? {}).join(', ') || 'none'));
    console.log('  Measurement warnings: ' + (snapshot.warnings?.length ?? 0));
    console.log('  Complete public payload (local file): ' + SNAPSHOT_FILE);
    if (await yesNo(rl, 'View the complete JSON before deciding?', false)) {
      rl.pause();
      runNpmScript('consent:preview', [], ROOT);
      rl.resume();
    }
    const enroll = await yesNo(rl, 'Publish your activity on Ledger?', false);
    if (!enroll) {
      console.log('\nKept private. You can publish later from your Ledger account.');
      return;
    }
    let managed = false;
    try {
      const response = await fetch('https://ledger.imagineqira.com/api/publish/v1/health', {signal: AbortSignal.timeout(5000), redirect:'error'});
      const health = await response.json().catch(() => null);
      managed = response.ok && health?.service === 'ledger-managed-publication' && health.version === 1;
    } catch { /* leave evidence local if service is unavailable */ }
    if (!managed) {
      console.log('Managed publishing is unavailable. Your signed record remains private.');
      console.log('The legacy GitHub route remains available separately: npm run list-me');
      return;
    }
    rl.pause();
    runNpmScript('publish:managed', [], ROOT);
    rl.resume();
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(`\nJoin failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
