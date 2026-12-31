# Preview-only deployment runbook

**Status:** offline preparation. Cloudflare access, billing state, actual zone routes and actual auth Worker are unverified. No cloud resource was created, no credentials were required for this runbook, and nothing has been published.

## A. Before touching Cloudflare

1. Sign into the existing JMC Cloudflare account via the normal dashboard. Verify the account and zone are the ones serving justminecraft.org. Do not share API tokens in chat. Record actual deployed auth Worker name, current version, custom domains, DNS proxy state, and the **complete zone Worker routes**. Export or screenshot the current route and resource configuration and save the export privately. Never add broad routes or replace existing ones.
2. Confirm that the account has room for a small additional D1 database and that R2 Standard is already enabled under acceptable billing terms. If an R2 signup/payment or plan upgrade appears, stop. No paid product activation and no extra credits.
3. Confirm both resource names are new: D1 `jmc-events-preview`, private Standard R2 `jmc-events-preview-images`. If either exists, inspect ownership; never reuse an unrelated DB or bucket. Do not enable R2 public access.
4. Obtain a complete JSON export of Workers zone routes, e.g. GET `/zones/{zone_id}/workers/routes` with an authorized zone read credential; the preflight tool is offline and accepts this exported JSON. The account owner must verify the export came from the right zone. It refuses existing routes within the planned API prefix (including exclusions or nested patterns) and incomplete pagination. It does not change route tables or infer actual account ownership.
5. Baseline smoke-test the normal public homepage, /me guest and existing logged-in session, News and staff Ledger through normal read-only paths. Record statuses (never capture private session cookies or expose staff records). Minecraft is not involved.

## B. Build and stage

Create a new D1 via Cloudflare dashboard and record its UUID. Create the new R2 private bucket; do not use existing News assets.
Run from bundle root; Python 3.11+ for TOML validation. No network or account access is used by this command:

```sh
python rollout/preflight.py --database-id <NEW_D1_UUID> --auth-worker <CONFIRMED_AUTH_WORKER> --output backend/wrangler.toml
```

This config has no route, no workers.dev or temporary preview URLs. It refuses overwrite. Inspect generated bindings. With authenticated Wrangler, use `wrangler d1 info jmc-events-preview` to verify the UUID. Dry-run bundling with `wrangler deploy --config wrangler.toml --dry-run` (run from backend). No deploy occurs in dry-run. Migrate only the verified empty new database:

```sh
wrangler d1 migrations list jmc-events-preview --remote --config wrangler.toml
wrangler d1 migrations apply jmc-events-preview --remote --config wrangler.toml
wrangler d1 migrations list jmc-events-preview --remote --config wrangler.toml
```

Check migration output, count known actual competitions, confirm zero sample ballots, and verify only confirmed historical names exist. Export preview DB after migration for baseline. Never migrate `jmc-news`, Ledger or other production resources.

Deploy new Worker without route only after verifying its name is unused or the existing Worker is the correct isolated preview Worker. Then generate route-enabled config using verified export:

```sh
python rollout/preflight.py --database-id <NEW_D1_UUID> --auth-worker <CONFIRMED_AUTH_WORKER> --routes-export <PRIVATE_ROUTE_EXPORT.json> --output backend/wrangler.routed.toml
```

Run this from bundle root. Dry-run the routed config first from backend. After independently checking that the route export is current, the only new route should be `auth.justminecraft.org/preview/road-to-end-8f42c7/events-api/*`. Cloudflare routes can take precedence over Custom Domains, and more specific path matches win; the caller-side service binding allows the new Worker to call existing auth directly without recursive route fetching. No changes to original auth Worker or DNS.

## C. Verify without polluting competition results

- Request API state anonymously: 200 with no personal data, zero simulated entries, current real contests only. Confirm header cache-control no-store and CORS exact site.
- Unauthenticated action request should return 401; wrong Origin must fail. Do not create a ballot or test submission in a real contest.
- Staff and ordinary verified account sign-in: inspect their authorized read views. Staff-only results preview should not be accessible to ordinary accounts. Check roles after cache TTL (existing auth cache ~60 seconds). Live tests requiring fake ballots/entries must run against a separate offline fixture DB, not the real contest.
- Verify existing auth /me, News, Ledger and public site as recorded. If any previously OK dependency regresses, roll back the newly added preview route immediately.

## D. Publish only two preview HTML files after API verification

The staging branch includes implementation, documentation and tests. **Do not merge the whole staging branch into main.** Copy only these paths from reviewed staging commit to a freshly read main HEAD, preferably in one atomic commit:

- `preview/road-to-end-8f42c7/events/index.html`
- `preview/road-to-end-8f42c7/index.html`

Verify the resulting commit contains precisely those two paths and no non-preview modifications. Non-force update only; if main moves, rebase solely the preview-file change on fresh main and compare again. Verify Pages deployment, sign-in, errors, loading, desktop and mobile from actual preview URLs. If there is a problem, restore original preview HTML (keeping unrelated concurrent commits).

## E. Rollback

1. Restore just the above two HTML files from original backup branch `preview-events-backup-20261231`; do not revert whole commits with unrelated changes.
2. Disable/remove only the newly added narrow route on Cloudflare. Keep original auth Worker configuration exactly unchanged.
3. Retain isolated Worker and D1/R2 data; export before any cleanup. Do not delete or change live resources. Confirm the previously recorded read-only baseline still works.

## Capacity and cost (documentation checked December 31, 2026)

On the current documented Workers Free tier D1 has up to 10 databases/account, 500 MB per DB, 5 GB aggregate, 5 million rows read/day and 100,000 written/day. Daily limits are shared with other D1 databases (e.g. the News/Staff service); the free account stops accepting D1 queries when limits are exhausted. Up to 1,000 D1 calls per invocation, and a batch counts as a call. See [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).

R2 Standard currently includes 10 GB-month, 1 million Class A and 10 million Class B requests per month; free egress. These are account-wide, not dedicated to the new bucket. Usage beyond allowances can incur charges. R2 Standard storage price changes from $0.015 to $0.0185 per GB-month starting January 1, 2027 for new subscriptions (March 15 for existing subscriptions). See [R2 pricing](https://developers.cloudflare.com/r2/pricing/). Verify the account's actual plan/usage and do not enable billing without owner's approval. The hardened preview Worker adds its own conservative cumulative storage guard (256 MiB across this preview and 64 MiB per account); these are preview safety limits, not the Cloudflare allowance. Illustrative non-production sizing: 50 entries x 6 screenshots x 1 MB maximum = 300 MB, above the guard. Normal compressed screenshots are usually smaller; verify actual image sizes and review quotas and reference-safe cleanup before release (never delete archived references). Do not treat this as a price guarantee or a hard cap.

[Routing and route precedence](https://developers.cloudflare.com/workers/configuration/routing/routes/) · [D1 command reference](https://developers.cloudflare.com/d1/cli-commands/) · [R2 command reference](https://developers.cloudflare.com/workers/wrangler/commands/r2/) · [Service bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/)
