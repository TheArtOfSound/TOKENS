import { describe,it,expect } from 'vitest';
import { RELEASE_TAG,parseBeta,selectUpdate } from '../releaseInfo';
const root='https://github.com/TheArtOfSound/TOKENS/releases/download/';
function release(n:number, name='ledger-win32-x64-setup.exe'){
  const tag='v0.2.0-portable.'+n;
  return {tag_name:tag,draft:false,assets:[name,name+'.sha256'].map(name=>({name,size:123,browser_download_url:root+tag+'/'+name}))};
}
describe('desktop release selection',()=>{
  it('chooses only matching complete immutable beta release',()=>{
    expect(selectUpdate([release(5),release(9),release(8)],'win32','x64')).toMatchObject({status:'available',installed:RELEASE_TAG,latest:'v0.2.0-portable.9'});
  });
  it('rejects drafts, missing checksums, external links and different architectures',()=>{
    const broken=release(10);broken.assets.pop();
    const external=release(11);external.assets[0].browser_download_url='https://example.invalid/setup.exe';
    expect(selectUpdate([broken,external,{...release(12),draft:true},release(13,'ledger-win32-arm64-setup.exe'),release(7)],'win32','x64')).toMatchObject({status:'current'});
  });
  it('rejects arbitrary tag schemes and handles unsupported platforms',()=>{
    expect(parseBeta('v0.2.0-portable.6/evil')).toBeNull();
    expect(selectUpdate([release(9)],'android','arm64')).toMatchObject({status:'unsupported'});
    expect(selectUpdate([release(9)],'linux','arm64')).toMatchObject({status:'unavailable'});
  });
});
