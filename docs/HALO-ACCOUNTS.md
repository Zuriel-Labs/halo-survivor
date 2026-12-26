# Halo Survivor accounts and progress

The alpha can still play anonymously in a local static server. The optional same-origin Node 24 backend implements Google OAuth with the upstream PokéTide state, nonce, PKCE, signed-token verification and pseudonymous account IDs; no requests go to the original game's live services. Saves are JSON snapshots with transactional revision checks. Sessions have server-side revocation; Google tokens are not persisted.

## Self-hosted canary

Run from the application directory with Node 24:

```
node server/halo-server.mjs
```

Replace example.invalid with your own self-hosted HTTPS domain. Configure the application's own Google Web OAuth client with authorized exact redirect `https://example.invalid/api/auth/google/callback`. Configure your Google consent settings and test users separately. Provide environment values through the deployment secret mechanism, never commit credentials or include them in the image.

| Variable | Value |
| --- | --- |
| PORT | 8080 |
| PUBLIC_ORIGIN | https://example.invalid |
| SQLITE_PATH | /data/halo.sqlite |
| GOOGLE_LOGIN | true to explicitly enable |
| GOOGLE_CLIENT_ID | independent Google OAuth client ID |
| GOOGLE_CLIENT_SECRET | independent Google OAuth client secret |
| GOOGLE_ID_SECRET | random stable secret, at least 32 characters, used to derive internal account IDs |
| SESSION_SECRET | separate random stable secret, at least 32 characters, used to sign session/transient OAuth cookies |
| STATIC_ROOT | application directory, default current directory |

The reverse proxy must preserve the original Host header. Use HTTPS, one app replica, a dedicated writable canary PVC mounted at /data, and /healthz for probes. Database and account secrets must remain stable across restarts; never share canary data or secrets with production. Back up SQLite with the supported online backup mechanism before upgrades/migrations. No separate database service is required. Keep WAL and journal files within the same persistent directory. The application creates its tables automatically; missing OAuth configuration disables sign-in instead of permitting a mock identity or bypass.

The optional account features require valid OAuth credentials and real Google configuration. The tests exercise synthetic signed identity fixtures and never assert actual Google consent or account access.

## Save behavior

- Anonymous progress remains a separate local save. Signing in starts or loads that Google account's independent progress.
- The browser keeps a separate account-specific cache for pending/offline writes; it never uploads anonymous or other accounts' data.
- Completed game save changes sync automatically. If two devices change progress concurrently, the older writer is prevented from overwriting newer progress. The player can load the cloud copy, with the pending local copy retained as an account-specific backup.
- Sign out on a shared device. Account-specific progress caches remain in the browser until its site data is cleared; they are not visible from the app while playing as a guest or another account. Do not treat a shared browser profile as a security boundary against its OS user.
- Use the upstream privacy and attribution notices appropriately. Signed-in accounts and saves are owned by this instance, not the upstream service.

## Tests

`node --test tests/halo-accounts.test.mjs` exercises separate signed-in accounts, restore, stale revisions, cross-account fencing, logout, expiration and persistence on reopen. The optional browser fixture `CHROMIUM_PATH=/path/to/chromium node tests/halo-browser-account.mjs` exercises the existing game UI against synthetic account responses; install Playwright in the test environment.
