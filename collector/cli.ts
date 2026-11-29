#!/usr/bin/env node
/**
 * `ledger` — the installable CLI.
 *
 * Until now every command was `npm run <x>` from a clone of this repo, which
 * meant joining required cloning a website to run a measurement tool. This is
 * the same code addressed as a normal command.
 *
 * THE WORKSPACE MODEL. The collector reads and writes cwd-relative paths
 * (`profile/`, `public/data/`, `.tokens-cache/`) in ~25 places. Rather than
 * rewrite all of them, that convention becomes the product: a Ledger workspace is
 * a directory, `ledger init` scaffolds one, and every other command operates on
 * the workspace you are standing in. That keeps the local-first story literal —
 * your evidence is a folder you own, not rows in someone's database — and it
 * means the published package behaves identically to the repo it came from.
 *
 * Subcommands dispatch by dynamic import so that starting the CLI does not pay
 * for loading the SQLite ledger, the signing stack, and the scanner when all the
 * user typed was `ledger --help`.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';

/**
 * The event ledger uses node:sqlite, which Node still marks experimental, so it
 * prints a warning on import. Bundling hoists that import, which meant plain
 * `ledger --version` emitted a SQLite stability warning — noise about an
 * internal storage choice that the reader cannot act on and did not ask about.
 * Only ExperimentalWarning is filtered; every other warning still surfaces.
 */
const emitWarning = process.emitWarning.bind(process);
process.emitWarning = ((warning: string | Error, ...rest: unknown[]) => {
  const name = typeof warning === 'string' ? rest[0] : warning?.name;
  if (name === 'ExperimentalWarning') return;
  return (emitWarning as (...a: unknown[]) => void)(warning, ...rest);
}) as typeof process.emitWarning;

const VERSION = '0.2.0';

const USAGE = `ledger ${VERSION} — a portable evidence record for AI-assisted work

USAGE
  ledger <command>

GETTING STARTED
  desktop       Open the local graphical application (portable build)
  join          Guided private setup and optional publication
  init          Create a Ledger workspace
  collect       Measure your local AI usage and sign a snapshot
  background-off  Revoke local background collection and remove its schedule
  publish       Publish a reviewed signed snapshot through Ledger
  pair          Connect your device to your Qira account
  list-me       Legacy GitHub directory enrollment

MANAGING IT
  status        Show what is measured, published, and consented to
  unlist        Withdraw from the public directory
  consent       Review or change what may be published
  export        Copy everything held locally about you

  --help, -h    This message
  --version, -v Print the version

Measuring is local and private. Publishing is a separate, explicit choice.
Docs: https://ledger.imagineqira.com
`;

const WORKSPACE_README = `# Ledger workspace

This directory holds your AI-work evidence record. Everything here is yours and
stays on this machine unless you explicitly publish.

  profile/profile.json   who you are, and where your snapshot is served
  profile/consent.json   what you have agreed may be published
  public/data/           your signed snapshot and history
  .tokens-cache/         incremental scan state (safe to delete)

Commands:

  ledger collect     measure and sign
  ledger status      see what is measured and published
  ledger list-me     join the public directory
  ledger unlist      withdraw

profile/ and .tokens-cache/ are gitignored by default: they hold your identity
and a per-device salt, neither of which should be committed anywhere.
`;

const GITIGNORE = `profile/
.tokens-cache/
node_modules/
`;

/** Scaffold a workspace without overwriting anything that already exists. */
function init(): void {
  const cwd = process.cwd();
  const made: string[] = [];
  const skipped: string[] = [];

  for (const dir of ['profile', 'public/data', 'public/data/profiles']) {
    const full = path.join(cwd, dir);
    if (existsSync(full)) skipped.push(`${dir}/`);
    else {
      mkdirSync(full, { recursive: true });
      made.push(`${dir}/`);
    }
  }

  const files: Array<[string, string]> = [
    [
      'profile/profile.json',
      `${JSON.stringify(
        {
          displayName: 'Your Name',
          headline: 'What you do',
          location: '',
          handle: '',
          snapshotUrl: '',
          workCategories: [],
          openTo: [],
          links: [],
        },
        null,
        2,
      )}\n`,
    ],
    ['README.md', WORKSPACE_README],
    ['.gitignore', GITIGNORE],
  ];

  for (const [rel, body] of files) {
    const full = path.join(cwd, rel);
    if (existsSync(full)) {
      skipped.push(rel);
      continue;
    }
    writeFileSync(full, body);
    made.push(rel);
  }

  console.log(`Ledger workspace ready in ${cwd}\n`);
  if (made.length) console.log(`  created:  ${made.join(', ')}`);
  if (skipped.length) console.log(`  kept:     ${skipped.join(', ')} (already existed)`);
  console.log('\nNext:');
  console.log('  1. Edit profile/profile.json — displayName and headline are required.');
  console.log('  2. ledger collect        measure and sign your first snapshot');
  console.log('  3. ledger list-me        publish it, if you want to (optional)');
}

async function main(): Promise<void> {
  const command = process.argv[2] ?? (process.env.LEDGER_BUNDLED === '1' ? 'desktop' : undefined);

  if (!command || command === '--help' || command === '-h' || command === 'help') {
    console.log(USAGE);
    return;
  }
  if (command === '--version' || command === '-v' || command === 'version') {
    console.log(VERSION);
    return;
  }

  if(command==='background-tick'||command==='background-off'){
    process.env.LEDGER_BUNDLED='1';
    process.env.LEDGER_CLI_ENTRY=path.resolve(process.argv[1]!);
    // Scheduled tasks have an explicit workspace working directory.
    if(command==='background-tick')process.env.LEDGER_WORKSPACE=process.cwd();
  }
  // Bundled launchers always use a persistent user-owned workspace. Internal
  // subprocesses inherit the same absolute workspace and executable.
  if (process.env.LEDGER_BUNDLED === '1') {
    const root = path.resolve(process.env.LEDGER_WORKSPACE || path.join(
      process.platform === 'win32' ? (process.env.LOCALAPPDATA || homedir()) :
      process.platform === 'darwin' ? path.join(homedir(), 'Library', 'Application Support') :
      (process.env.XDG_DATA_HOME || path.join(homedir(), '.local', 'share')), 'Ledger'));
    mkdirSync(root, {recursive:true, mode:0o700});
    process.env.LEDGER_WORKSPACE = root;
    process.chdir(root);
    if (command === 'collect' || command === 'ingest') {
      let consent: {createdBy?: string; sources?: Record<string, boolean>} | null = null;
      try { consent = JSON.parse(readFileSync(path.join(root,'profile','consent.json'),'utf8')); } catch { /* no valid consent */ }
      if (consent?.createdBy !== 'user' || !consent.sources || !Object.values(consent.sources).some(v => v === true)) {
        throw new Error('Run Ledger guided setup and approve your activity sources before measurement.');
      }
    }
  }
  switch (command) {
    case 'desktop':
      if (process.env.LEDGER_BUNDLED !== '1') throw new Error('Use the portable Ledger launcher for desktop mode.');
      await import('./desktop.js');
      return;
    case 'join':
      await import('./join.js');
      return;
    case 'pair':
    case 'pair:device':
      await import('./pairDevice.js');
      return;
    case 'publish':
    case 'publish:managed':
      await import('./publishManaged.js');
      return;
    case 'consent:preview':
      process.argv[2] = 'preview';
      await import('./consent.js');
      return;
    case 'consent:delete':
      process.argv[2] = 'delete';
      await import('./consent.js');
      return;
    case 'init':
      init();
      return;
    case 'background-off': {
      const {disableBackground}=await import('./lib/background.js');
      disableBackground();
      console.log('Persistent local collection permission revoked.');
      return;
    }
    case 'background-tick': {
      const {backgroundAllowed,recordBackgroundResult}=await import('./lib/background.js');
      if(!backgroundAllowed())return;
      const {withCollectionLockAsync}=await import('./lib/collectionLock.js');
      try{
        await withCollectionLockAsync(async()=>{
          if(!backgroundAllowed())return;
          process.env.LEDGER_INTERNAL_COLLECT='1';
          process.env.TOKENS_CCUSAGE_ONLINE='0';
          await import('./collectV2.js');
          recordBackgroundResult(process.exitCode?'failed':'completed');
        });
      }catch{recordBackgroundResult('paused');}
      return;
    }
    case 'collect': {
      if(process.env.LEDGER_BUNDLED!=='1'){await import('./collectV2.js');return;}
      const {withCollectionLockAsync}=await import('./lib/collectionLock.js');
      await withCollectionLockAsync(async()=>{
        process.env.LEDGER_INTERNAL_COLLECT='1';
        await import('./collectV2.js');
      });
      return;
    }
    case 'ingest':
      if(process.env.LEDGER_BUNDLED==='1'&&process.env.LEDGER_INTERNAL_COLLECT!=='1'){
        const {withCollectionLockAsync}=await import('./lib/collectionLock.js');
        await withCollectionLockAsync(()=>import('./ingest.js'));
      }else await import('./ingest.js');
      return;
    case 'list-me':
      await import('./listMe.js');
      return;
    case 'unlist':
      await import('./unlist.js');
      return;
    case 'status':
      await import('./status.js');
      return;
    case 'consent':
      process.argv.splice(2, 1, process.argv[3] || 'show');
      await import('./consent.js');
      return;
    case 'export':
      await import('./consent.js');
      return;
    default:
      console.error(`Unknown command: ${command}\n`);
      console.error(USAGE);
      process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
