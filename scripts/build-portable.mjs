// Build a portable platform-native distribution using the Node runtime that
// actually executed this build. No Git, npm, or separately installed Node at runtime.
import { cpSync, mkdirSync, writeFileSync, chmodSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
const root=process.cwd();
if(Number(process.versions.node.split('.')[0])!==24)throw new Error('Build using Node 24 LTS');
const windows=process.platform==='win32';
const out=path.join(root,'dist-portable','ledger-'+process.platform+'-'+process.arch);
rmSync(out,{recursive:true,force:true});
mkdirSync(path.join(out,'runtime'),{recursive:true});
execFileSync(process.execPath,['scripts/build-cli.mjs'],{stdio:'inherit'});
cpSync('dist-cli',path.join(out,'app'),{recursive:true});
writeFileSync(path.join(out,'app','package.json'),JSON.stringify({type:'module',private:true})+'\n');
const runtime=path.join(out,'runtime',windows?'node.exe':'node');
copyFileSync(process.execPath,runtime);
if(!windows)chmodSync(runtime,0o755);
if(existsSync('LICENSE'))copyFileSync('LICENSE',path.join(out,'LICENSE'));
const sh = '#!/bin/sh\nset -eu\nBASE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)\nexport LEDGER_BUNDLED=1\nexport LEDGER_CLI_ENTRY="$BASE/app/ledger.js"\nexec "$BASE/runtime/node" "$LEDGER_CLI_ENTRY" "$@"\n';
const cmd = '@echo off\r\nsetlocal\r\nset "LEDGER_BUNDLED=1"\r\nset "LEDGER_CLI_ENTRY=%~dp0app\\ledger.js"\r\n"%~dp0runtime\\node.exe" "%LEDGER_CLI_ENTRY%" %*\r\nset "LEDGER_EXIT=%ERRORLEVEL%"\r\nif "%~1"=="" pause\r\nexit /b %LEDGER_EXIT%\r\n';
if(windows)writeFileSync(path.join(out,'Ledger.cmd'),cmd);
else {writeFileSync(path.join(out,'ledger'),sh,{mode:0o755});}
writeFileSync(path.join(out,'START-HERE.txt'),
  'Ledger portable collector — development build\n\n'+
  (windows?'Open Ledger.cmd.':'Open a terminal in this folder and run ./ledger to open the local graphical application.')+
  '\nFollow the guided setup. No Git, npm or separate Node installation is required.\n'+
  'Nothing is published without a separate explicit decision.\n'+
  'The local workspace is stored outside this application folder. Removing the application does not erase your activity records.\n'+
  'Optional provider integrations may require their own tools; the native adapters are included.\n'+
  'This is not a signed installer. Do not bypass operating system security warnings.\n');
const env={...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:path.join(out,'app','ledger.js')};
const version=execFileSync(runtime,[env.LEDGER_CLI_ENTRY,'--version'],{env,encoding:'utf8'}).trim();
if(!/^0\.2\.0$/.test(version))throw new Error('Unexpected bundled CLI version: '+version);
execFileSync(runtime,[env.LEDGER_CLI_ENTRY,'--help'],{env,stdio:'inherit'});
console.log('Portable build verified:',out);
