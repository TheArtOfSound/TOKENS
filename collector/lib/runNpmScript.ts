import { execFileSync } from 'node:child_process';
import path from 'node:path';

export interface NpmInvocation {
  file: string;
  args: string[];
}

function assertSafeArg(value: string): void {
  if (!/^[a-zA-Z0-9_:@./=+-]+$/.test(value)) {
    throw new Error(`Unsafe internal npm argument: ${value}`);
  }
}

export function buildNpmInvocation(
  platform: NodeJS.Platform,
  script: string,
  extra: string[] = [],
  comSpec = process.env.ComSpec,
): NpmInvocation {
  const npmArgs = ['run', script, ...extra];

  if (platform === 'win32') {
    npmArgs.forEach(assertSafeArg);
    return {
      file: comSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', ['npm', ...npmArgs].join(' ')],
    };
  }

  return { file: 'npm', args: npmArgs };
}

export function runNpmScript(script: string, extra: string[] = [], cwd = process.cwd()): void {
  if (process.env.LEDGER_BUNDLED === '1') {
    if (!['join','collect','ingest','consent:preview','consent:delete','pair:device','publish:managed','list-me'].includes(script)) throw new Error('Unsupported bundled command: ' + script);
    const entry = process.env.LEDGER_CLI_ENTRY;
    if (!entry || !path.isAbsolute(entry)) throw new Error('Bundled collector entry is missing.');
    execFileSync(process.execPath, [entry, script, ...extra], {cwd, stdio:'inherit',env:process.env});
    return;
  }
  const invocation = buildNpmInvocation(process.platform, script, extra);
  execFileSync(invocation.file, invocation.args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
  });
}
