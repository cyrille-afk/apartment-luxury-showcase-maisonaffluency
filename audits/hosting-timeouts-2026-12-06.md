# Published hosting timeout investigation — 6 December 2026

## Outcome

The observed 45-second failures occur in the hosting platform's deployment-storage delivery, before the application's request handler runs. The underlying reason that storage reads stall is not exposed by available diagnostics. This investigation did not repair that platform failure and does not establish permanent recovery.

## Confirmed evidence

- Today's published requests recorded eight HTTP 503 failures and one HTTP 502 through 12:38 UTC.
- 503 logs identify `R2ReadStalledError`, `storage read budget of 45000 ms spent in body`, and `failure_class: storage_stalled`, at `serveSSR` / `fetchFromDynamicWorkerLoader`.
- Affected English paths include `/`, `/gallery`, `/designers`, `/journal` and `/status`. The `/zh?source=pwa` 502 identifies a lost connection at the same hosting-serving stack, not a translation exception.
- Failures occurred across multiple deployment content hashes, both before and after the image migration.
- Latest observed failures: `/journal` at 12:32:31.456 UTC and `/designers` at 12:34:22.273 UTC, after the live deployment built at 12:28:30.299 UTC.
- Live `/version.json` reports commit `df43fd5ee226a29c6aaaa62a2dac7ca87b7f0d34`, which includes image migration `871a68b18`.
- Both project app-health and the public platform status reported no active incident despite those recorded failures. An empty health report is not evidence of no outage.

## Image and deployment audit

- All 142 migrated image addresses returned HTTP 200 with image content types.
- The ten largest migrated images were downloaded, decoded, and checked against their recorded byte sizes; all were intact.
- All 142 migrated originals were removed, representing 96,004,133 bytes (91.56 MiB). No dangling imports of those removed originals were found.
- Remaining `src/assets` source files total approximately 285.01 MiB; `public` totals 23.81 MiB. These are source inventories, **not measurements of the deployed server bundle**. Unreferenced source images are not automatically deployment assets; the inspected build scripts do not copy that image collection.
- No local production artifact exists and the available platform interfaces do not expose the live server artifact size/manifest. Consequently, server bundle size cannot be ruled in or out as a contributing factor.
- Fresh browser loads of English `/` and Chinese `/zh` each downloaded exactly 2,190,361 decoded JavaScript bytes across 220 script requests. This does not show a Chinese-only browser bundle increase, nor does it measure server bundle size.
- The CDN migration is functioning but did **not** eliminate the hosting timeout. There is no evidence that broken image pointers caused the observed deployment-storage failures.

## Live verification

- Between 12:38:43 and 12:46:47 UTC, six public pages were checked every 30 seconds for eight minutes: `/`, `/gallery`, `/journal`, `/zh`, `/zh/designers`, `/status`.
- **102 of 102 requests returned HTTP 200**, with no hosting fallback; the longest measured request was 4.072 seconds.
- Eighteen additional gallery checks through the www domain, apex domain and published Lovable address all succeeded; the latter two redirect to www and are not independent hosting origins.
- Four unique-query page loads also returned 200; these avoid repeated identical URLs but do not prove a cold hosting instance.
- Fresh desktop browser checks of four pages and mobile checks of three pages rendered successfully, with no captured page exceptions or server 5xx responses. Mobile checks showed no horizontal overflow. Screenshots were inspected.
- Published error/request telemetry returned no new 5xx failures from 12:38 through 12:47:18 UTC. Logs may arrive later; this is a bounded observation, not an uptime guarantee or a repair claim.

## What remains blocked

Hosting-platform repair is required for the deployment-storage stall; the project has no exposed control to repair that delivery layer. No database resize, application retry loop, language removal, or blind republish was performed: none is an evidenced remedy for this failure. No application behavior, pricing, access, images, or saved data was changed during this investigation.

Other older server logs contain product-render invalid-URL errors, and visitor telemetry recorded two isolated browser errors in 24 hours. These are separate from the identified hosting-storage failure and were not conflated with its cause.