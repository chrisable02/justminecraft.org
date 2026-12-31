# JMC Events preview integration — December 31, 2026

Scope: only `/preview/road-to-end-8f42c7/`. This is not a production release; the existing homepage, authentication, Ledger, Stats, News and Minecraft were not changed. The original public preview is backed up at the immutable baseline Git commit `ec2cf6e9a5f863a90654878fdb77e26ebcd81bec`, on branch `preview-events-backup-20261231`. The prepared implementation is on a separate branch. Never merge or deploy before reviewing this checklist. The second-pass rollout runbook and offline preflight are in rollout/.

## Design

- Existing JMC website and Discord login remain in use.
- Existing auth uses a host-only HttpOnly session cookie on `auth.justminecraft.org`; therefore an events subdomain cannot receive it.
- A new Worker will serve only `https://auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/*` with an independent D1 DB, R2 bucket and a caller-side binding to the existing auth Worker. It verifies the cookie through the existing authenticated `/me` endpoint rather than trusting browser-supplied identity or copying secrets.
- The Auth Worker remains unchanged. Before adding a route, confirm its actual name and existing route/Custom Domain configuration; abort if the targeted route would shadow other paths or require modifications to the live Auth Worker. Use a narrowly scoped new route only.
- Only the existing three staff roles qualify. Player submissions and creation require Whitelisted without Timeout; self-voting remains allowed. User identity is a stable Discord account ID, votes are private, and the API is the source of truth for phase and results.
- Only confirmed competition facts are seeded. The Starter Base announcement confirms the three trophy recipients; neither individual rank nor vote totals are known, so none are imported. No fictional entries or ballots.

## Deployment and rollback (not yet performed)

1. A signed-in Cloudflare account with proper permission is required. Review billing/free-plan capacity; do not activate paid features or purchase credits. Confirm exact route isolation: `auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/*`, not a wider wildcard. Record existing routes, deployed Worker versions, bindings and DNS before creating anything. Check whether worker is named `jmc-auth`.
2. Create preview-only D1 database and private R2 bucket, then fill in the values in the provided Worker configuration. Never reuse the existing News or Ledger database, R2 bucket or credentials. Apply migration only to the new preview database. Start with local Wrangler checks; verify `wrangler d1 migrations list` identifies only the new database.
3. Deploy only the new preview Worker and its exact route following the backend README. Verify no-cookie unauthenticated API access and browser login with real Whitelisted, timed-out and staff accounts. Smoke-test unchanged `/me`, News, Ledger and Stats; do not touch Minecraft. Confirm actual vote privacy and R2 retrieval.
4. Only after the preview endpoint works, copy the two preview HTML files from the staging branch into the same preview paths on main. Keep shared assets and every non-preview site page unchanged. Check GitHub Pages deployment and open the exact preview homepage and Events links. No fake data may be added to public preview; use an isolated local test database for required scenarios.
5. Rollback is reversible: restore the original two preview HTML files from the backup branch (without reverting any concurrent changes elsewhere), remove only the newly added narrowly scoped route/Worker, and retain new D1/R2 data until exported/backed up. Do not remove other routes, bindings or databases.

## Test results (isolated)
The real JavaScript Worker was exercised with the migration in an in-memory SQLite D1-style adapter, mock-auth identities and mock R2. Eight API suites passed. The prepared UI also ran in Chromium against that same Worker: separate sessions submitted images, saw each other's entries, voted, updated the same ballot, and saw results only after publication; the preview homepage followed the shared voting state. The 1440×900 desktop and 390×844 mobile check used actual baseline shared CSS/JS. Initial DOM-ready contest appearance was approximately 200–240 ms locally (not internet or Cloudflare performance). An additional frontend-only fixture suite passed 32 checks. Tests do not use actual players, ballots or the live API.

The actual Cloudflare account, real Discord permissions and live deployment were not tested because the dashboard required sign-in. The public preview remains unchanged so the existing demo is not replaced with an inoperative backend-dependent frontend.

## Reproduce
Run from this bundle root with Node 24+ (built-in SQLite); install Playwright and a supported Chromium binary locally if needed. Set CHROMIUM_PATH to its path.
```sh
node --test tests/backend.test.mjs
node --test tests/integration.mjs
node frontend/test_frontend.cjs
```
The original HTML is in baseline, updated HTML in frontend. The integration tests use actual baseline assets from tests/assets. No credentials or production data are in this bundle.

A separate Miniflare/workerd test also passed using local Cloudflare D1 and R2 implementations (not the in-memory adapter). It exercised migration, the binding to a fixture auth Worker, upload/persistent object readback, submission, editable ballot, hidden closed results, staff preview, and publication. Run with Miniflare 4 installed: `node --test tests/runtime.test.cjs`. This still does not exercise the actual Cloudflare account or Discord guild.

Git branch: `preview-events-backend-20261231` contains the exact prepared preview pages at their future deployment paths; the implementation and tests are under the preview's `events-dev` directory. The complete downloadable bundle also includes the exact baseline and shared assets, so it is the recommended source for rerunning the browser tests and comparing changes.

## Second pass
See rollout/SECOND-REVIEW.md for the second review results and rollout/DEPLOYMENT.md for the exact preview-only handoff, capacity/cost checks, rollback and offline config validation. The original first-pass implementation is retained in the prior bundle and staging commit. The separate test suites under tests/ and rollout/ cover security regressions, data consistency and representative local scale. Synthetic fixtures remain entirely local.
