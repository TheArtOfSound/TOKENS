// Native packaging from the already-tested portable runtime. No signing
// certificate is created or impersonated. Packages remain unsigned beta.
import { cpSync, mkdirSync, writeFileSync, chmodSync, rmSync, existsSync, copyFileSync, readFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root=process.cwd(), platform=process.platform, arch=process.arch;
const src=path.resolve('dist-portable','ledger-'+platform+'-'+arch), out=path.resolve('release-assets');
const work=mkdtempSync(path.join(tmpdir(),'ledger-native-'));
const mountedImages=new Set();
const run=(command,args,options={})=>execFileSync(command,args,{stdio:'inherit',timeout:180000,...options});
const checksum=file=>writeFileSync(file+'.sha256',createHash('sha256').update(readFileSync(file)).digest('hex')+'  '+path.basename(file)+'\n');
const copy=(a,b)=>cpSync(a,b,{recursive:true});
const envFor=(dir,workspace)=>({...process.env,LEDGER_BUNDLED:'1',LEDGER_CLI_ENTRY:path.join(dir,'app','ledger.js'),LEDGER_WORKSPACE:workspace,LEDGER_DESKTOP_NO_OPEN:'1'});
function attachImage(image,mount,readOnly=false){
  // Remember a possibly mounted filesystem even if hdiutil reports an error
  // after attaching. Never recursively delete a still-mounted image.
  mountedImages.add(mount);
  run('hdiutil',['attach',image,...(readOnly?['-readonly']:[]),'-nobrowse','-mountpoint',mount]);
}
function detachImage(mount){
  let last;
  for(let attempt=0;attempt<5;attempt++){
    try{run('hdiutil',['detach',mount]);mountedImages.delete(mount);return;}
    catch(error){last=error;if(attempt<4)Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1000*(attempt+1));}
  }
  throw last;
}
function smoke(dir){
  run(process.execPath,['scripts/smoke-desktop.mjs'],{env:{...process.env,LEDGER_PACKAGE_ROOT:dir}});
}
try{
  if(!existsSync(path.join(src,'NODE-LICENSE.txt')))throw Error('Run archive-portable first to include runtime license');
  mkdirSync(out,{recursive:true});
  if(platform==='win32'){
    const program=process.env.ProgramFiles||'C:\\Program Files';
    const x86=process.env['ProgramFiles(x86)']||program;
    const csc=[path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework','v4.0.30319','csc.exe'),path.join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319','csc.exe')].find(existsSync);
    if(!csc)throw Error('Windows .NET Framework compiler not found');
    const payload=path.join(work,'payload');copy(src,payload);
    run(csc,['/nologo','/target:winexe','/platform:anycpu','/reference:System.Windows.Forms.dll','/out:'+path.join(payload,'Ledger.exe'),path.resolve('packaging/windows/LedgerLauncher.cs')]);
    let iscc=[path.join(x86,'Inno Setup 6','ISCC.exe'),path.join(program,'Inno Setup 6','ISCC.exe'),path.join(x86,'Inno Setup 7','ISCC.exe'),path.join(program,'Inno Setup 7','ISCC.exe')].find(existsSync);
    if(!iscc) {
      run('choco',['install','innosetup','--yes','--no-progress']);
      iscc=[path.join(x86,'Inno Setup 6','ISCC.exe'),path.join(program,'Inno Setup 6','ISCC.exe'),path.join(x86,'Inno Setup 7','ISCC.exe'),path.join(program,'Inno Setup 7','ISCC.exe')].find(existsSync);
    }
    if(!iscc)throw Error('Inno Setup compiler missing');
    run(iscc,['/DSourceRoot='+payload,'/DBuildArch='+arch,'/DOutputRoot='+out,path.resolve('packaging/windows/ledger.iss')]);
    const setup=path.join(out,'ledger-win32-'+arch+'-setup.exe'),installed=path.join(work,'installed'),workspace=path.join(work,'workspace');
    mkdirSync(workspace);writeFileSync(path.join(workspace,'keep.txt'),'preserve user data');
    run(setup,['/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-','/DIR='+installed]);
    run(path.join(installed,'Ledger.exe'),['--version'],{env:envFor(installed,workspace)});
    smoke(installed);
    run(path.join(installed,'unins000.exe'),['/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART']);
    if(readFileSync(path.join(workspace,'keep.txt'),'utf8')!=='preserve user data')throw Error('Uninstall removed user data');
    checksum(setup);
  }else if(platform==='darwin'){
    const stage=path.join(work,'volume'), app=path.join(stage,'Ledger.app'), mac=path.join(app,'Contents','MacOS'),payload=path.join(app,'Contents','Resources','collector');
    mkdirSync(mac,{recursive:true});copy(src,payload);
    copyFileSync('packaging/macos/Info.plist',path.join(app,'Contents','Info.plist'));
    const launcher='#!/bin/sh\nset -eu\nBASE=$(CDPATH= cd -- "$(dirname -- "$0")/../Resources/collector" && pwd)\nexport LEDGER_BUNDLED=1\nexport LEDGER_CLI_ENTRY="$BASE/app/ledger.js"\nexec "$BASE/runtime/node" "$LEDGER_CLI_ENTRY" "$@"\n';
    writeFileSync(path.join(mac,'Ledger'),launcher,{mode:0o755});
    run('plutil',['-lint',path.join(app,'Contents','Info.plist')]);
    run('ln',['-s','/Applications',path.join(stage,'Applications')]);
    // Ad-hoc integrity signing, not Developer ID or notarization.
    run('codesign',['--force','--deep','--sign','-',app]);
    run('codesign',['--verify','--deep','--strict',app]);
    const dmg=path.join(out,'ledger-darwin-'+arch+'.dmg');
    // Auto-sizing -srcfolder can underestimate space for a large signed Node
    // executable. Allocate an explicit HFS+ image, copy, then compress it.
    const stagingDmg=path.join(work,'staging.dmg'), stagingMount=path.join(work,'staging-mounted');
    mkdirSync(stagingMount);
    run('df',['-h',work,out]);
    const usedKb=Number(execFileSync('du',['-sk',stage],{encoding:'utf8'}).trim().split(/\s+/)[0]);
    if(!Number.isFinite(usedKb)||usedKb<=0)throw Error('Cannot measure staged application.');
    const imageMiB=Math.max(256,Math.ceil(usedKb/1024*1.5)+64);
    run('hdiutil',['create','-size',imageMiB+'m','-fs','HFS+','-volname','Ledger',stagingDmg]);
    attachImage(stagingDmg,stagingMount);
    try{
      run('ditto',[app,path.join(stagingMount,'Ledger.app')]);
      run('ln',['-s','/Applications',path.join(stagingMount,'Applications')]);
      run('codesign',['--verify','--deep','--strict',path.join(stagingMount,'Ledger.app')]);
    }finally{detachImage(stagingMount);}
    run('hdiutil',['convert',stagingDmg,'-format','UDZO','-o',dmg]);
    rmSync(stagingDmg,{force:true});
    const mount=path.join(work,'mounted');mkdirSync(mount);
    attachImage(dmg,mount,true);
    try{
      run(path.join(mount,'Ledger.app','Contents','MacOS','Ledger'),['--version'],{env:envFor(payload,path.join(work,'workspace'))});
      smoke(path.join(mount,'Ledger.app','Contents','Resources','collector'));
    }finally{detachImage(mount);}
    checksum(dmg);
  }else if(platform==='linux'){
    const stage=path.join(work,'deb'), payload=path.join(stage,'opt','ledger'), control=path.join(stage,'DEBIAN');
    mkdirSync(control,{recursive:true});copy(src,payload);
    const desktop=path.join(stage,'usr','share','applications'),icon=path.join(stage,'usr','share','icons','hicolor','scalable','apps');
    mkdirSync(desktop,{recursive:true});mkdirSync(icon,{recursive:true});
    copyFileSync('packaging/linux/ledger.desktop',path.join(desktop,'ledger.desktop'));
    copyFileSync('packaging/linux/ledger.svg',path.join(icon,'ledger.svg'));
    writeFileSync(path.join(control,'control'),[
      'Package: ledger-qira','Version: 0.2.0~beta6','Section: utils','Priority: optional',
      'Architecture: '+(arch==='arm64'?'arm64':'amd64'),'Maintainer: Qira LLC <support@imagineqira.com>',
      'Depends: libc6 (>= 2.28), libstdc++6, xdg-utils','Homepage: https://ledger.imagineqira.com/',
      'Description: Local-first AI activity evidence collector',
      ' Measure selected usage sources locally and optionally publish a signed record.',''
    ].join('\n'));
    const deb=path.join(out,'ledger-linux-'+arch+'.deb');
    run('dpkg-deb',['--root-owner-group','--build',stage,deb]);
    run('dpkg-deb',['--info',deb]);
    const extracted=path.join(work,'extracted');run('dpkg-deb',['-x',deb,extracted]);
    smoke(path.join(extracted,'opt','ledger'));
    checksum(deb);
  }else throw Error('Unsupported target '+platform);
  console.log('Native package built and packaged runtime verified: '+platform+' '+arch);
}finally{
  if(mountedImages.size===0)rmSync(work,{recursive:true,force:true});
  else console.error('Preserving temporary image directory because unmount could not be confirmed.');
}
