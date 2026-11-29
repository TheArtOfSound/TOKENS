// Public release manifest verified after the release job succeeded.
// Update this only after a new public tag and all corresponding checksum files
// exist. Downloading does not require a live GitHub API call.
export const DESKTOP_TAG='v0.2.0-portable.6';
export const DESKTOP_RELEASE='https://github.com/TheArtOfSound/TOKENS/releases';
export const DESKTOP_ASSETS=[
  {
    "name": "ledger-darwin-arm64.dmg",
    "size": 43548086
  },
  {
    "name": "ledger-darwin-arm64.dmg.sha256",
    "size": 90
  },
  {
    "name": "ledger-darwin-arm64.tar.gz",
    "size": 39554478
  },
  {
    "name": "ledger-darwin-arm64.tar.gz.sha256",
    "size": 93
  },
  {
    "name": "ledger-darwin-x64.dmg",
    "size": 44655594
  },
  {
    "name": "ledger-darwin-x64.dmg.sha256",
    "size": 88
  },
  {
    "name": "ledger-darwin-x64.tar.gz",
    "size": 40374534
  },
  {
    "name": "ledger-darwin-x64.tar.gz.sha256",
    "size": 91
  },
  {
    "name": "ledger-linux-arm64.deb",
    "size": 33099814
  },
  {
    "name": "ledger-linux-arm64.deb.sha256",
    "size": 89
  },
  {
    "name": "ledger-linux-arm64.tar.gz",
    "size": 44628776
  },
  {
    "name": "ledger-linux-arm64.tar.gz.sha256",
    "size": 92
  },
  {
    "name": "ledger-linux-x64.deb",
    "size": 33205232
  },
  {
    "name": "ledger-linux-x64.deb.sha256",
    "size": 87
  },
  {
    "name": "ledger-linux-x64.tar.gz",
    "size": 44948287
  },
  {
    "name": "ledger-linux-x64.tar.gz.sha256",
    "size": 90
  },
  {
    "name": "ledger-win32-arm64-setup.exe",
    "size": 22317760
  },
  {
    "name": "ledger-win32-arm64-setup.exe.sha256",
    "size": 95
  },
  {
    "name": "ledger-win32-arm64.zip",
    "size": 31107024
  },
  {
    "name": "ledger-win32-arm64.zip.sha256",
    "size": 89
  },
  {
    "name": "ledger-win32-x64-setup.exe",
    "size": 25047398
  },
  {
    "name": "ledger-win32-x64-setup.exe.sha256",
    "size": 93
  },
  {
    "name": "ledger-win32-x64.zip",
    "size": 35208983
  },
  {
    "name": "ledger-win32-x64.zip.sha256",
    "size": 87
  }
].map(a=>({...a,browser_download_url:DESKTOP_RELEASE+'/download/'+DESKTOP_TAG+'/'+a.name}));
