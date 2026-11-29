# Ledger customer release — 2026-11-29
## Verified public release
- Desktop beta 8: https://github.com/TheArtOfSound/TOKENS/releases/tag/v0.2.0-portable.8
- Production package workflow: https://github.com/TheArtOfSound/TOKENS/actions/runs/46322502313
- All six native build targets and publishing job succeeded. Public release manifest independently read back: twelve native/portable packages and twelve SHA-256 files.
- Desktop browser acceptance: https://github.com/TheArtOfSound/TOKENS/actions/runs/46322222213
- Scheduler acceptance: https://github.com/TheArtOfSound/TOKENS/actions/runs/46322222222
- Browser test uses synthetic provider logs, checks explicit consent, first-run measurement, navigation, reload, refresh, 7/30/90-day selector and no external browser requests. Screenshot evidence artifact 15335015164.
## Customer-facing product
- Live homepage, navigation, download flow, account entry, directory and public profile redesign.
- Desktop four-screen workspace (Activity, Sources, Share, Settings), background opt-in, local diagnostics, update discovery.
- Beta 8 adds bounded daily history and provider totals from the currently authorized signed record.
- Help FAQ merged in PR 20; production workflow 46322816558.
- Pinned Beta 8 downloads in PR 21. Do not claim the custom-domain links are current until browser readback confirms all six selections.
## Acceptance still required
- Real new-user enrollment, physical-device installation and restart, and continuing scheduler measurement (CI lifecycle checks do not establish long-term behavior).
- Trusted Windows publisher signing and Apple Developer ID/notarization; no bypass of security warnings.
- No claim of 25 real users, successful conversion rate or retention until observed. Downloads are not unique people.
## Next phase
Prioritize 5 observed clean enrollments before additional broad feature development. Record OS/architecture, installation result, whether a first private record was created, elapsed time, actual blockers, whether user understood optional sharing, and voluntary follow-up after seven days. Never require publication or request raw logs, credentials or private records. Keep collection private; use only explicitly volunteered feedback. Fix demonstrated friction and repeat the same acceptance checks.
