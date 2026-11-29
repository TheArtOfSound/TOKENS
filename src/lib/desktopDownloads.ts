// Public manifest verified after release publication; do not pin unpublished tags.
export const DESKTOP_TAG='v0.2.0-portable.7';
export const DESKTOP_RELEASE='https://github.com/TheArtOfSound/TOKENS/releases';
export const DESKTOP_ASSETS=[
  {
    "name": "ledger-darwin-arm64.dmg",
    "size": 43557142
  },
  {
    "name": "ledger-darwin-arm64.dmg.sha256",
    "size": 90
  },
  {
    "name": "ledger-darwin-arm64.tar.gz",
    "size": 39556758
  },
  {
    "name": "ledger-darwin-arm64.tar.gz.sha256",
    "size": 93
  },
  {
    "name": "ledger-darwin-x64.dmg",
    "size": 44654342
  },
  {
    "name": "ledger-darwin-x64.dmg.sha256",
    "size": 88
  },
  {
    "name": "ledger-darwin-x64.tar.gz",
    "size": 40376800
  },
  {
    "name": "ledger-darwin-x64.tar.gz.sha256",
    "size": 91
  },
  {
    "name": "ledger-linux-arm64.deb",
    "size": 33101782
  },
  {
    "name": "ledger-linux-arm64.deb.sha256",
    "size": 89
  },
  {
    "name": "ledger-linux-arm64.tar.gz",
    "size": 44632763
  },
  {
    "name": "ledger-linux-arm64.tar.gz.sha256",
    "size": 92
  },
  {
    "name": "ledger-linux-x64.deb",
    "size": 33175906
  },
  {
    "name": "ledger-linux-x64.deb.sha256",
    "size": 87
  },
  {
    "name": "ledger-linux-x64.tar.gz",
    "size": 44942919
  },
  {
    "name": "ledger-linux-x64.tar.gz.sha256",
    "size": 90
  },
  {
    "name": "ledger-win32-arm64-setup.exe",
    "size": 22317503
  },
  {
    "name": "ledger-win32-arm64-setup.exe.sha256",
    "size": 95
  },
  {
    "name": "ledger-win32-arm64.zip",
    "size": 31108794
  },
  {
    "name": "ledger-win32-arm64.zip.sha256",
    "size": 89
  },
  {
    "name": "ledger-win32-x64-setup.exe",
    "size": 25047442
  },
  {
    "name": "ledger-win32-x64-setup.exe.sha256",
    "size": 93
  },
  {
    "name": "ledger-win32-x64.zip",
    "size": 35210754
  },
  {
    "name": "ledger-win32-x64.zip.sha256",
    "size": 87
  }
].map(a=>({...a,browser_download_url:DESKTOP_RELEASE+'/download/'+DESKTOP_TAG+'/'+a.name}));
