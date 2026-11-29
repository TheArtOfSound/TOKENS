import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const folder='ledger-'+process.platform+'-'+process.arch;
const root=path.resolve('dist-portable',folder);
const target=path.resolve('release-assets');
mkdirSync(target,{recursive:true});
const version=process.versions.node;
const licenseCandidates=[path.join(path.dirname(process.execPath),'LICENSE'),path.join(path.dirname(process.execPath),'..','LICENSE')];
const license=licenseCandidates.find(p=>existsSync(p));
if(license)copyFileSync(license,path.join(root,'NODE-LICENSE.txt'));
else {
  const url='https://raw.githubusercontent.com/nodejs/node/v'+version+'/LICENSE';
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error('Cannot obtain exact bundled runtime license.');
  const text=await response.text();
  if(!text.includes('Permission is hereby granted'))throw new Error('Unexpected Node license.');
  writeFileSync(path.join(root,'NODE-LICENSE.txt'),text);
}
writeFileSync(path.join(root,'BUILD-INFO.txt'),'Ledger portable beta\nCommit: '+(process.env.GITHUB_SHA||'local')+'\nNode: '+version+'\nPlatform: '+process.platform+' '+process.arch+'\n');
const archive=path.join(target,folder+(process.platform==='win32'?'.zip':'.tar.gz'));
if(process.platform==='win32'){
  // The input and output paths are generated internally, not supplied by users.
  execFileSync('tar.exe',['-a','-cf',archive,'-C',path.dirname(root),folder],{stdio:'inherit'});
}else{
  execFileSync('tar',['-czf',archive,'-C',path.dirname(root),folder],{stdio:'inherit'});
}
const hash=createHash('sha256').update(readFileSync(archive)).digest('hex');
writeFileSync(archive+'.sha256',hash+'  '+path.basename(archive)+'\n');
console.log(path.basename(archive)+' SHA-256 '+hash);
