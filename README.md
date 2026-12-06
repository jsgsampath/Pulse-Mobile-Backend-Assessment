# Pulse

Pulse is a mock paid audio-call app. A caller signs in with a development OTP, adds mock wallet credits, and starts a timed call with Asha. There is no audio, SMS, or payment integration. The backend is the sole authority for wallet balances and ₹1 per started minute billing.

## Architecture

This repository is an npm workspaces monorepo:

- `backend/` is a TypeScript Express API. Routes validate requests with Zod, services contain business rules, and better-sqlite3 persists callers, sessions, wallets, top ups, OTPs, and calls.
- `mobile/` is a React Native app built with Expo, Expo Router, and TypeScript. Its API client stores the bearer token with Expo SecureStore.
- The backend seeds one caller and listener; valid OTP requests can add callers with separate wallets. SQLite transactions make top ups, call starts, call minute debits, and call termination records atomic.

## Technology stack

React Native, Expo, Expo Router, TypeScript, Node.js, Express, SQLite, better-sqlite3, Zod, Jest, Supertest, Git, and npm.

## Node.js compatibility

The repository does not set a single Node.js version in `engines`. CI installs the full workspace and checks types, builds the backend and Expo web bundle, and runs both test suites on each matrix version:

| Node.js line | CI coverage | Release status as of December 2026 |
| --- | --- | --- |
| 20 | Yes, legacy compatibility check | End of life; use only when required by an existing environment |
| 22 | Yes | Maintenance LTS |
| 24 | Yes | Maintenance LTS |
| 26 | Yes | Active LTS |
| Current LTS (`lts/*`) | Yes, tracks the latest LTS | Currently resolves to Node 26; advances when Node publishes a newer LTS |

These are CI targets, not locally verified results. The current code uses Node built-ins available in these releases. The selected `better-sqlite3` 12.11.1 release declares support for Node 20, 22, 23, 24, 25, and 26. It includes a native SQLite addon, so run `npm ci` under the Node version you intend to use; when a matching prebuilt binary is unavailable, installation needs a working C/C++ build toolchain (and Python for `node-gyp`). A later Node LTS line is not claimed as supported until the driver and this CI job pass on it. The SQLite database itself remains a normal durable file, and the driver provides direct file access, WAL, and synchronous transactions used to keep wallet and billing updates atomic.

`sql.js` was evaluated but not adopted. It runs SQLite in WebAssembly, but the database is held in memory and must be exported and written back to disk to persist each change. That adds a persistence layer and write/restore failure cases without improving this app's durability or concurrent billing semantics. Existing SQLite files are not migrated or rewritten by this compatibility change. See the [Node.js release schedule](https://github.com/nodejs/Release) for current lifecycle status.

## Prerequisites

- Node.js 22, 24, or 26 and a current npm release. Node 20 can run the project but is end of life and is not recommended for new deployments.
- Git
- For a device run: Expo Go or an Android/iOS simulator. The mobile app can also be opened in Expo web for a quick UI check.

## Install

From the repository root:

```sh
cp .env.example .env
npm ci
npm run db:init
```

On PowerShell, use `Copy-Item .env.example .env` instead of `cp` if needed. The backend reads the root `.env`; Expo reads the app-level `mobile/.env`, so copy `mobile/.env.example` to `mobile/.env` as well and set the address appropriate for your simulator.

Run `npm ci` with the Node.js version you intend to use. It installs the SQLite native addon for that environment. If you switch Node versions later, run `npm ci` again so `node_modules` is rebuilt for the active runtime; this does not touch the SQLite data file. If no prebuilt addon is available for your OS/architecture, install a C/C++ compiler and Python before running it.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Controls development OTP exposure and logging. OTPs are never returned in production. |
| `PORT` | `4000` | API listening port. |
| `DATABASE_PATH` | `./data/pulse.sqlite` | SQLite file path. |
| `OTP_TTL_SECONDS` | `300` | OTP lifetime; minimum 30 seconds. |
| `EXPO_PUBLIC_API_URL` | `http://localhost:4000` | API base URL used by Expo. On an Android emulator use `http://10.0.2.2:4000`; on a physical phone use the computer's LAN IP. |

Sessions use cryptographically random opaque tokens stored as SHA-256 hashes in SQLite, so this demo does not need a signing secret. Configure HTTPS and an OTP delivery provider before any public deployment.

## Run the backend

```sh
npm run backend:dev
```

The API listens at `http://localhost:4000`. Check it at `GET /health`. To build and run the compiled server:

```sh
npm --workspace backend run build
npm --workspace backend start
```

## Run the mobile app

Set `EXPO_PUBLIC_API_URL` in `mobile/.env` to the address reachable from your simulator or device, then run:

```sh
npm run mobile:start
```

Use `npm --workspace mobile run android`, `ios`, or `web` where the matching simulator or platform is installed. On a real phone, `localhost` points to the phone itself; use the development computer's LAN address.

### Run in a desktop browser

Set `EXPO_PUBLIC_API_URL=http://localhost:4000` in `mobile/.env`, start the backend with `npm run backend:dev`, then start Expo with `npm run mobile:start` and press `w`. The browser demo keeps the session token in memory and requires a fresh login after a page reload. Native iOS and Android builds use Expo SecureStore.

## Seeded caller and OTP

- Caller: `+910000000001`
- Starting wallet: `₹0`
- Listener: Asha (`listener_asha`)
- In development, request an OTP for the seeded caller or another valid phone number from the login screen. The API response and server log contain that development OTP. A first OTP request creates a separate zero-balance caller wallet. The code expires after five minutes and is single use.
- In production, the mock flow does not deliver codes and never returns them. A real OTP delivery integration is intentionally out of scope.

## Add credits

Open **Add credits** in the app and choose ₹5, ₹10, ₹20, or enter a whole custom amount. The endpoint credits mock money immediately and records a top up transaction. No payment is charged.

## Billing policy

The backend charges `₹1` per started minute. It charges the first minute atomically when a call connects, with no separate hold. Elapsed time comes from the server clock; the client cannot submit a duration or charge amount. Additional minutes are charged once when a heartbeat reaches a new started minute. Repeated requests in the same minute are idempotent because the call tracks billed minutes and the database has a unique `(call_id, billing_minute)` constraint. If the wallet cannot pay for the next started minute, the server ends the call without taking an extra debit. Thus ₹1 is enough to start and pays through the first minute; with no additional credit the call ends when it reaches the next billing minute. A call with ₹0 cannot start.

The mobile app sends a heartbeat every 15 seconds and on app resume. Billing catches up from elapsed server time when the next heartbeat arrives. If the app is suspended or offline, the server can only process an automatic end once it receives another request; this demo does not run a background billing worker.

## API

Successful responses use `{ "data": ... }`; errors use `{ "error": { "code", "message" } }`. Authenticated endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/otp/request` | No | Body `{ "phone": "+910000000001" }`; in development includes `developmentCode`. |
| `POST` | `/auth/otp/verify` | No | Body `{ "phone": "...", "code": "123456" }`; returns bearer token. |
| `GET` | `/auth/me` | Yes | Returns the authenticated caller's ID, phone number, account timestamps, and status. |
| `GET` | `/wallet` | Yes | Caller balance and currency. |
| `POST` | `/wallet/topups` | Yes | Body `{ "amount": 10 }`; positive integer mock credit. |
| `GET` | `/listeners` | Yes | Returns seeded Asha. |
| `POST` | `/calls` | Yes | Body `{ "listener_id": "listener_asha" }`; connects and charges minute one. Repeating returns the caller's active call. |
| `GET` | `/calls/history?limit=20&offset=0` | Yes | Returns only the caller's records, newest first, with pagination, `total_count`, and persisted account summary. Limit is 1–100. |
| `GET` | `/calls/history/summary` | Yes | Returns totals computed from all persisted calls, independent of page size. |
| `GET` | `/calls/:id` | Yes | Returns an owned call's status, elapsed/duration seconds, charges, start/end wallet balances, termination reason, and current wallet balance. |
| `POST` | `/calls/:id/heartbeat` | Yes | Applies any due billing and may automatically end the call. Body is empty. |
| `POST` | `/calls/:id/end` | Yes | Manually ends an owned call; repeated end is safe. |
| `GET` | `/health` | No | Process health check. |

History pages contain `items`, root `total_count`, an account summary (`totalCalls`, `totalDurationSeconds`, `totalMinutesTalked`, `totalAmountSpent`, `completedCalls`), and pagination metadata. Each item includes listener, status, ISO start/end timestamps, server duration, actual charged total, and recorded wallet balances. Status values are `active`, `completed` (manual hang-up), `auto_ended` (wallet could not cover a due minute), and `ended` (legacy record with no termination reason). Call details use the same authenticated `GET /calls/:id` route. The mobile history screen initially displays three records and labels how many are loaded; **Load more** fetches additional pages while summary totals include the entire account history.

The `users` table stores `phone_number`, `created_at`, `updated_at`, and `account_status`. Existing `phone` columns are renamed in place and existing callers are marked active; their IDs and phone values remain. The `calls` table is migrated in place on initialization: legacy `user_id` is renamed to `caller_id`; existing IDs, timestamps, and charges remain. Existing ended rows get duration derived from their stored server timestamps. Wallet balances and termination reasons that were not captured by the older schema remain `null`/unknown rather than being guessed. Before an on-disk schema migration, initialization writes a uniquely named `.pre-migration-<timestamp>-<process>.bak` SQLite snapshot beside the database. It does not reset or delete the existing database.

Call history displays the backend's actual settled amount. This project retains its connect-charge policy: minute one is debited when a call connects, and additional started minutes are charged from elapsed server time. Therefore a call at 00:00:59 already shows the connect debit. The history UI never derives charges from its displayed duration.

## Tests and checks

```sh
npm test
npm --workspace mobile run test:timer
npm run typecheck
npm run build
npm run db:init
```

Backend tests use an injected deterministic clock and an in-memory SQLite database. GitHub Actions repeats install, type checking, backend and Expo web builds, and both test suites across Node.js 20, 22, 24, 26, and the latest LTS line.

## Demo video recording checklist

1. Show the branded login and enter the seeded phone number.
2. Show the development OTP in the API response or server log and complete verification.
3. Show the zero balance, attempt a call, and show the insufficient balance message.
4. Add mock credits and show the updated wallet.
5. Start a call with Asha; show the connected timer, server-reported remaining balance, and end button.
6. Demonstrate manual end and the finished summary. For billing-boundary behavior, use the automated API tests or advance a test clock rather than waiting in the UI.
7. State that media, OTP delivery, and payment processing are mocked.

## Known limitations

- Audio and video are intentionally mocked.
- OTP codes are available only in development; there is no SMS provider.
- Top ups are mock credits; there is no payment provider.
- Any phone number accepted by the phone validation can request a development OTP; unknown numbers receive a new account and zero-balance wallet. OTP delivery remains mocked.
- Sessions are opaque random tokens, persisted as hashes in SQLite, and expire after 30 days. There is no refresh or revoke endpoint.
- In an offline or suspended app, an automatic call end is applied on the next heartbeat/API request; there is no background job to close calls independently.
- Configure API URL and HTTPS for a deployed mobile build. The default development URL is for local use.
- The local Android Metro export was verified with `--no-bytecode` because this Windows Node/React Native install does not include the Hermes compiler executable. Use an Android/iOS Expo development client or an environment with Hermes tooling for a production Hermes bundle.
