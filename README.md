# VibeMail

Cross-platform email client project for Windows, Android, and Linux.

## Project status

This repository starts with the desktop client foundation and CI packaging workflow. Real email sending/receiving requires a configured mail provider or a separately deployed mail backend; the client must never pretend local demo messages are delivered.

## Stack

- Desktop: Electron + TypeScript + React
- Android: Kotlin application scaffold
- Backend: Python + FastAPI service scaffold
- Native utilities: C++ core module scaffold
- Optional integrations: C# Windows helper and Java mail adapter modules

Each language is isolated in a module with a concrete platform/integration role. The app does not need every language at runtime.

## Desktop development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
npm run build
npm run dist:win
```

Windows installer output: `release/VibeMail-Setup.exe`.

## Security and email providers

Do not commit passwords, OAuth client secrets, API tokens, or signing keys. Use environment variables and provider OAuth flows. Gmail and Outlook integrations require provider registration and user authorization. A custom `@vibemail` address requires a domain, DNS records (MX/SPF/DKIM/DMARC), and a properly operated mail server; this repository does not claim that such infrastructure is already provisioned.

## CI

GitHub Actions runs desktop checks and creates Windows/Linux artifacts on pushes and tags. Android and backend modules have separate build/test jobs as their toolchains are added.


## Accounts and onboarding (0.4.0)

The first launch opens a registration flow instead of inserting sample inbox messages. The flow detects the operating-system/browser language through `navigator.language` (Russian or English), and lets the user choose a language. Registration collects first name, optional surname, birth month/year, unique nickname, VibeMail address, and password. Profile and account records are stored by the FastAPI service in SQLite; passwords are PBKDF2-HMAC-SHA256 hashes, never plaintext.

- Regular addresses use `nickname@vibe.new`.
- The reserved owner signup name `owner` maps to `owner@vibe.dev` and can be registered only once and requires the private `VIBEMAIL_OWNER_SETUP_KEY` configured on the API server.
- The owner session is bound to the device ID created by the client. This is an application-level device lock, not hardware-backed identity.
- Profile nickname/avatar editing and an owner-only account list are available in Settings.

### Deploy the account API

1. Create a Render service from this repository using the included `render.yaml` blueprint. It provisions the FastAPI container and a persistent disk for the SQLite database (Render's paid persistent-disk plan may be required).
2. Copy the deployed service URL, for example `https://your-service.onrender.com`.
3. In Render's service Environment settings, set `VIBEMAIL_OWNER_SETUP_KEY` to a long private value. Use it only when creating the one owner account. Do not put this key in GitHub or the app build.
4. In GitHub repository Settings → Secrets and variables → Actions → Variables, add `VITE_API_URL` with that service URL (no trailing slash).
5. Re-run the VibeMail CI workflow. Desktop builds will then point to the deployed account API.

Without this deployment and the `VITE_API_URL` variable, the packaged app cannot create cross-device accounts; it will attempt the local development API at `http://127.0.0.1:8000`.

**Important:** this account API provides VibeMail identities and profile persistence. It is not an SMTP/IMAP mail server. Actual inbound/outbound email still requires a real mail provider, registered domains, DNS MX/SPF/DKIM/DMARC records, and mail-server integration. The current Android Kotlin screen is still a native placeholder and does not yet use this registration UI.
