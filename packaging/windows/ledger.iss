#ifndef SourceRoot
  #error "SourceRoot is required"
#endif
#ifndef BuildArch
  #error "BuildArch is required"
#endif
#ifndef OutputRoot
  #error "OutputRoot is required"
#endif
[Setup]
AppId={{6A8FB444-351D-4D08-9692-2BFF43D7A320}
AppName=Ledger
AppVersion=0.2.0-beta.6
AppPublisher=Qira LLC
AppPublisherURL=https://ledger.imagineqira.com/
AppSupportURL=https://ledger.imagineqira.com/join/
DefaultDirName={localappdata}\Programs\Ledger
DefaultGroupName=Ledger
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
CloseApplications=yes
RestartApplications=no
UninstallDisplayIcon={app}\Ledger.exe
OutputDir={#OutputRoot}
OutputBaseFilename=ledger-win32-{#BuildArch}-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
#if BuildArch == "arm64"
ArchitecturesAllowed=arm64
ArchitecturesInstallIn64BitMode=arm64
#else
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
#endif
[Files]
Source: "{#SourceRoot}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{autoprograms}\Ledger"; Filename: "{app}\Ledger.exe"; WorkingDir: "{app}"
[UninstallRun]
Filename: "{app}\Ledger.exe"; Parameters: "--disable-background"; Flags: runhidden waituntilterminated; RunOnceId: "RevokeLedgerLocalBackground"
[Run]
Filename: "{app}\Ledger.exe"; Description: "Open Ledger"; Flags: nowait postinstall skipifsilent
; User activity lives in %LOCALAPPDATA%\Ledger, outside the install directory.
; Never remove that directory automatically.
