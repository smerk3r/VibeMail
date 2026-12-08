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
