# PocketProof 📱

> **How long will my money last?** — A mobile-first personal finance app for Indian college students.

## Features

- 🏦 **Allowance Runway** — Live calculation of safe daily spend and projected run-out date
- ⚡ **Can I Afford This?** — Real-time purchase verdict before you spend
- 📊 **Analytics** — Category breakdown, daily burn charts, spending trends
- 👥 **Group Splits** — Shared expenses with UPI settle-up deep links (GPay / PhonePe / Paytm)
- 📂 **Statement Import** — Client-side CSV parser with SHA-256 deduplication (zero data leaves your device)
- 📱 **Native Android App** — Capacitor 6 wrapper with haptics, local notifications, and offline sync

## Tech Stack

- **Frontend**: React 18 + Vite + TypeScript + Tailwind CSS
- **Backend**: Supabase (Postgres + Auth + RLS)
- **Android**: Capacitor 6 + native plugins
- **Money**: 100% integer paise arithmetic (zero float drift)
- **Dates**: Asia/Kolkata IST throughout

## Run Locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 20 unit tests
npm run build      # production build
npx cap sync android  # sync to Android project
```

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

Without credentials, the app runs in **Demo Mode** with pre-seeded student data.

## Build Android APK

The GitHub Actions workflow (`.github/workflows/build-android.yml`) automatically builds:
- **Debug APK** — for direct installation
- **Release AAB** — for Google Play Store

## License

MIT
