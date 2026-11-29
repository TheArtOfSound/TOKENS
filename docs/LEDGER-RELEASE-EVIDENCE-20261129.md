# Ledger release evidence — 2026-11-29

## Verified on actual Cloudflare infrastructure
- Isolated D1: ledger-onboarding-stage-20261129; all three migrations applied.
- Existing preview Worker reused by uploading separate versions without changing active traffic because the account hit its 500-Worker limit.
- API health and empty directory verified via HTTPS.
- First synthetic lifecycle attempt failed at publication: Workers fetch rejects redirect: 'error'.
- Fix d52e718c8331806caf4f98bf988a84ffc6e83172 uses redirect: 'manual' and rejects non-success responses.
- Cloudflare synthetic smoke version 6e4e146a-2352-4f0d-87b2-d63c0c400c28 passed all 20 checks: synthetic Oort handoff, authenticated account, start/approve/claim pairing, consent denial, publication, digest readback, directory, independent sync grant, update, withdrawal, non-resurrection, revocation and account deletion.
- Synthetic fixture only: minimal canonical signed record, not real collector output; synthetic Oort HMAC secret is generated in memory per test. A staging-only diagnostic wrapper returned exception descriptions; it is not part of the production Worker.
- Verified zero remaining accounts, pairings, devices, snapshots and grants in the isolated database.
- Preview URLs disabled again after testing. Existing preview deployment dd0f3978-2b5d-4b1f-8d64-3dc9f69c0347 and production account Worker deployment 6f45bb14-3ced-435f-b27c-8acd7c4bc943 remained unchanged.

## Existing CI evidence
Release candidate 6c882520e2ae3b0eaebd6cb0b67ff450582027d9:
- https://github.com/TheArtOfSound/TOKENS/actions/runs/46270449767 — portable matrix passed.
- https://github.com/TheArtOfSound/TOKENS/actions/runs/46270449815 — full validation passed, deployment skipped on PR.

## Release gates still open
- Latest commit CI after redirect fix.
- Real collector-produced signed fixture through full managed publication.
- Production database migration, inherited Oort secret binding verification and promotion.
- Public download distribution with actual checksums, current join-page copy, native visual and interactive tests, real Oort login.
- Native signing/notarization and persistent background refresh remain unimplemented.

Do not expose the staging smoke entrypoint on production. Do not claim the full application is live based on these staging results.
