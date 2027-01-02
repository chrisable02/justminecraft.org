# Events Event Team permission upgrade — prepared, not deployed

Source: JMC-Notifications-Update.zip, SHA-256 `52dbaa880c047d13e54352e9378e4a301f448ad52a9e968834220a08b49e881d`, exact previous deployed worker package (the update deployed as Cloudflare version e6382385-6f3b-4ea3-bf30-f10da85f4ecd). All internal checksums verified. Use the exact source package; if newer Worker source has been deployed, review/rebase this minimal patch against that source instead.

**Do not deploy this as part of static preview changes.** It changes existing Events Worker access once explicitly approved. Preserve existing wrangler.toml routes, D1, R2, AUTH binding, secret and cron. There is no schema change.

- `canManageEvents`: active verified Chrisable or Discord Event Team role; unrelated Admin/Moderator/Helper/Shopping Council do not inherit access. Use a stable `JMC_EVENT_TEAM_ROLE_ID` Discord role ID in the existing Worker configuration; an absent binding uses exact `Event Team` name from trusted AUTH response.
- `isStaff`: exclusively verified active Chrisable, retained for owner-only sensitive notification admin APIs. Team members cannot read notification settings/aggregates/templates or queue News/test DMs.
- Event Team members can manage events, reports, entries, banners and official/community competition settings, and see anonymous aggregate standings only once voting is closed. Ballot identity is not exposed.
- Player creation, voting, attendance and reporting eligibility stay protected by existing whitelist/timeout controls. Modifying another event is separately guarded. Existing automatic notification scheduler and opt-ins remain unchanged.
- The application inbox is separately role-checked by its own backend.
- Preview frontend supports new capability while old backend remains fail-closed: `3fb7ab22d1fc3100977f12a1971a93a8394816a3`.

## Apply to a disposable source copy first

Apply `event-team-permissions.patch` with `git apply --check` then `git apply` from the extracted original package directory (or use standard `patch -p1`). Run `node maintenance-test.mjs` with Node supporting node:sqlite; all tests use an isolated in-memory SQLite database and fake Discord fetch. No real player changes or DMs. Before any approved deployment, inspect current live version and compare the installed source files to the original digest list; run Wrangler dry-run with existing config; create a D1 recovery bookmark. Do not reapply test fixture migrations remotely.

Original source hashes:
```
8f727fd20f2be717ba24e3c52f3e8a56c5ec338916a90150b95b4d84b2597219  worker.mjs
9ac0c48b8d77cc912453a33c1d0df8bbc6ee96edad244157eb9ffaa349e7106a  reminders-api.mjs
cbe194acb58f182071bb0a238c28e35a438e59884444cc9c5d5ca9533530f31d  notification-categories.mjs
0ab82f2955fb3d1a0fd7d11543450d2e1e151cb0c66c88dc5d07ff163c96f4bb  maintenance-test.mjs
```

Patched source hashes:
```
bffbf21b6b830ee853ea47a33f1809fb5d145f79ee21424064487f50d3a60c75  worker.mjs
c3acc6c4b8a328e09558b5440e7d3a69e7707cdbe6409d173a63c3c36d5d1dd9  reminders-api.mjs
cb81a480ff44110016dcaf25c9d5eb622f1ef8a9317272a3f5cac203b6e4e738  notification-categories.mjs
ec2264341bdcc8bbeae2ed75cb1dd171b989cdf1cef6f126f0da008391f079a6  maintenance-test.mjs
```

All existing tests and additional role matrix passed locally. Re-run post-deployment authenticated checks using only test accounts, without real notification sends.
