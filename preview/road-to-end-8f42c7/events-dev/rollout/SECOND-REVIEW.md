# JMC Events second-pass review — December 31

All changes are confined to the staging branch. No live service was modified.

## Backend
- Stable revision numbers prevent stale ballots and other edits from overwriting newer changes.
- Transactional state snapshots prevent a closed staff preview from mixing with later ballot data. State retrieval batches 9 SQL statements for public/player views or 11 for staff, regardless of event/contest count.
- RSVP waitlists update atomically and in order; raising capacity promotes eligible waiting accounts.
- Event owners cannot resurrect completed/cancelled events or hide a voted contest. Staff retain moderation powers without erasing ballots, and active event quotas apply when transferring or uncancelling events.
- Added reasonable daily event/host update limits and a preview-only lifetime media quota of 64 MiB/account and 256 MiB total. Image parsing checks container structure, dimensions and animation; it is not full pixel decoding. Failed/unlinked media still consumes reserved quota until reference-safe cleanup is implemented.
- Withdrawn media is no longer served as cacheable data. Private votes remain visible only to the account that cast them, with no selections in moderation history.
- Unpublished legacy standings/recap staff metadata is protected from accidental loss and hidden from the public.

## Frontend
- Prevent stale ballot overwrites; present a reload/retry path on conflicts.
- Prevent refresh from destroying an in-progress draft, edit or focused search; purge staff state when staff view is disabled or access is revoked.
- Treat injected markup as text, filter unsafe image references, suppress bogus winner/trophy when no ballots exist.
- Send only changed staff metadata; preserve original revision; improve error messages, keyboard labels and narrow mobile layout.
- Link the roadmap to the stable official competition ID even when renamed.

## Verified with isolated test fixtures
- 16 backend suites, plus scale test: 50 competitions, 300 entries, 1,000 ballots and a 40-request burst. One D1 batch per state request. Local 40-request burst completed in ~0.34 seconds; public and staff test response sizes ~103 and 120 KB. Not a production capacity claim.
- Local Cloudflare workerd D1 and R2 integration pass.
- Actual frontend+Worker integration passes; desktop 250ms and mobile 173ms to local competition DOM ready in the final test. Not a live latency measurement.
- 32 original browser assertions + 20 adversarial checks across desktop, 390px mobile and 320px touch mobile. No JavaScript page errors.
- Six offline deployment configuration tests pass. Wrangler dry-run bundled the hardened Worker (43.08 KiB, 12.32 KiB gzip); only expected independent D1/R2 and caller auth bindings were listed.

## Release blockers
Sign in to the existing Cloudflare account; verify plan, resource names, exact route, actual auth service and quota before deployment. See DEPLOYMENT.md. No real Discord account or remote D1/R2 or live preview performance verification yet. Co-host identity linking, safe orphan storage cleanup, ongoing archive quota/pagination and account-wide quota monitoring should be addressed before wider release. No artificial player data or results may be committed to the active contest.
