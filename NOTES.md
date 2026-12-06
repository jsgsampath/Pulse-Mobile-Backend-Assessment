# Engineering notes

## Design decisions

- The repo uses npm workspaces but keeps backend and mobile dependencies scoped to their own package manifests.
- Express routes and controllers perform transport validation; services own wallet, OTP, and call rules.
- SQLite uses integer rupee credits and integer millisecond timestamps. The seeded listener and caller have stable IDs so local setup is repeatable.
- Session tokens are generated with Node's cryptographic random source. Only SHA-256 token hashes are persisted, so a database read does not reveal active bearer tokens.
- Call start is idempotent for a caller with an active call: it returns that call and does not charge again. A partial unique index backs up the service check.
- The call history API uses the existing call row as the durable record. Migrations rename the legacy caller column and add final duration, wallet snapshots, end reason, and creation time without dropping rows.
- History status is `completed` for a manual hang-up, `auto_ended` when the next minute could not be funded, and `ended` for older records whose termination reason was not saved. Active calls remain visible with a live server-calculated duration.

## Server-authoritative billing

The phone sends no time or charge values. The service calculates elapsed time from its injected clock and reads the current wallet inside the same SQLite transaction that decides billing. The first minute is charged on connect. A call's `charged_minutes` and the unique `(call_id, billing_minute)` transaction constraint make concurrent and repeated heartbeats safe. When a new minute is due and the wallet cannot fund it, the service marks the call ended without decrementing the balance. Integer credits avoid floating point currency errors.

## Development mistake found and fixed

During implementation, OTP exposure was initially checked against the process-wide `NODE_ENV` directly inside the authentication service. That made the development/production behavior ignore the app's injected environment setting, which is used by tests and can be set by the app factory. I changed the service to receive `nodeEnv` as a dependency and use that value for both logging and response exposure. This was found by reviewing the testable app configuration and corrected before the API tests were run.

## Node.js and database portability

- Node.js is not pinned with an `engines` restriction. CI checks Node.js 20, 22, 24, and 26; Node 20 is retained only as an end-of-life compatibility check. The current local environment has not run the full version matrix.
- `sql.js` was assessed as a pure WebAssembly alternative. It requires explicit persistence of exported in-memory database images; keeping the current driver avoids rewriting the database layer, supports the existing SQLite file and WAL behavior, and uses SQLite's established transaction path for billing. No existing database data is migrated by this work.
- OTP requests can create additional caller records on demand; each new caller receives a separate zero-balance wallet.

## Trade-offs and limitations

- better-sqlite3 provides synchronous, atomic transactions and direct access to the existing SQLite file. The installed package contains a native addon; common Node/platform builds use prebuilt binaries and a source-build toolchain is needed when no matching binary is published. A larger deployment would likely use a managed database and a connection pool.
- One seeded caller and one listener keep the OTP and call lifecycle easy to demonstrate. There is no signup or listener management UI.
- The app uses 15-second foreground heartbeats and reconciles on resume. A background job would be needed to end unattended calls promptly while a client stays offline.
- The PC web demo keeps its auth token in memory for the browser tab because Expo SecureStore has no web implementation. Native iOS and Android builds continue to use SecureStore.
- Development OTP is returned to the developer and logged; production hides it but has no delivery provider, by design.
- The mobile token is in Expo SecureStore. The demo uses a configurable base URL; production must use HTTPS and a reachable host.
- History totals use persisted call rows; legacy wallet snapshots and end reasons remain unavailable where the prior schema did not record them. Current call charges are connect-based and the UI reports actual backend ledger totals.
- UI checks depend on an available simulator or Expo client. Backend behavior is covered by API tests with deterministic time.
