# Flooo

**An open-source cycle, fertility, pregnancy, and perimenopause companion with Supabase cloud sync & multi-device memory.**

Flooo runs as a modern **Web App** (optimized for mobile & desktop, deployable instantly to Vercel/Netlify), and can also be bundled into native iOS and Android packages via Capacitor.

---

## Features

- **Cycle & Symptom Tracking:** Flow, basal body temperature, ovulation tests, symptoms, mood, notes, and activity.
- **Supabase Cloud Sync & Memory:** Automatically remembers the active user session and keeps logs in sync across all devices via Supabase PostgreSQL.
- **Fast Offline Experience:** Backed by IndexedDB (`Dexie`) with instant response times even offline.
- **Privacy & Security:** Complete Row Level Security (RLS) ensuring each user can only read/write their own data.
- **No Subscription Gate:** Tracking, pattern insights, reports, and pregnancy guidance are completely free and open.

---

## Quick Start (Web App)

### 1. Install prerequisites

You need [Node.js](https://nodejs.org/en/download) and [pnpm](https://pnpm.io/).

```sh
npm install -g pnpm
```

### 2. Install dependencies & run development server

```sh
pnpm install
pnpm dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Supabase Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run the schema file located at [`supabase/schema.sql`](supabase/schema.sql).
3. Copy your project URL and Anon Public Key from **Project Settings > API**.
4. Create `.env` inside `app/`:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
   *(You can also configure your Supabase keys directly inside the Settings page of the app).*

---

## Deploying to Vercel

1. Push this repository to GitHub: `https://github.com/achwanyaa/flooo.git`
2. Import the repository into [Vercel](https://vercel.com).
3. In Vercel Project Settings, add Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy! The included `vercel.json` will automatically build the Vite web app.

---

## Building Native Mobile Apps (Optional)

```sh
# Sync web build to native shells
pnpm --filter @flooo/app native:sync

# Open Android Studio
pnpm --filter @flooo/app native:android

# Open Xcode (Mac only)
pnpm --filter @flooo/app native:ios
```

---

## License

AGPL-3.0 — see [LICENSE](LICENSE).
