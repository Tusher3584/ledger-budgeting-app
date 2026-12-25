# Ledger — Personal Monthly Budget

A minimal, responsive personal budgeting web app (PWA) for tracking monthly income, expenses, and remaining balance in Bangladeshi Taka (৳), with Supabase Authentication and PostgreSQL cloud synchronization across desktop and mobile.

## Tech Stack

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS v4** (Light & Dark themes)
- **Supabase** (Auth + PostgreSQL + Row Level Security)
- **Lucide Icons**
- **PWA** (Web App Manifest + Service Worker)

## Project Structure

```text
├── public/
│   ├── icons/              # PWA icons (192x192, 512x512)
│   ├── icon.svg            # App SVG icon
│   └── sw.js               # Service worker for PWA installability
├── supabase/
│   └── schema.sql          # PostgreSQL tables, indexes, triggers, and RLS policies
├── src/
│   ├── app/
│   │   ├── globals.css     # Theme tokens and animations
│   │   ├── layout.tsx      # Root layout, fonts, theme/auth/toast providers
│   │   ├── manifest.ts     # Web App Manifest
│   │   ├── page.tsx        # Dashboard (monthly budget history)
│   │   └── month/[id]/page.tsx # Monthly budget detail page
│   ├── components/
│   │   ├── AppHeader.tsx       # Top bar with theme toggle and sync/account status
│   │   ├── AppShell.tsx        # Auth gate wrapper
│   │   ├── AuthProvider.tsx    # Supabase session & Local Preview state
│   │   ├── AuthScreen.tsx      # Sign in / Sign up / Setup notice
│   │   ├── ConfirmDialog.tsx   # Confirmation modal for deletions
│   │   ├── DashboardView.tsx   # Empty state & monthly cards grid
│   │   ├── EntrySection.tsx    # Reusable Income / Expenses CRUD section
│   │   ├── MonthDetailView.tsx # Summary strip & Income/Expenses layout
│   │   ├── MonthModal.tsx      # Create / Edit Month dialog
│   │   ├── PwaRegister.tsx     # Service worker registration
│   │   ├── ThemeProvider.tsx   # Light / Dark theme controller
│   │   └── ToastProvider.tsx   # Subtle operation feedback toasts
│   ├── lib/
│   │   ├── budget-service.ts   # Data layer (Supabase + Local Preview fallback)
│   │   ├── format.ts           # Taka formatting, totals calculation, validation
│   │   └── supabase.ts         # Supabase browser client
│   └── types/
│       └── budget.ts           # TypeScript domain types
├── .env.example
└── package.json
```

## 1. Configure Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run**.
   - This creates the `months` and `entries` tables, uniqueness constraints (preventing duplicate months per user), cascade deletes, indexes, and strict Row Level Security (RLS) policies.
3. Go to **Authentication → Providers → Email** and ensure Email authentication is enabled.
4. Go to **Project Settings → API** and copy:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon / public key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
5. Copy `.env.example` to `.env.local` and paste your credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

## 2. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> Note: If `.env.local` is not configured yet, the app will explicitly notify you that cloud sync is not configured and let you try a browser-only **Local Preview** mode without pretending to sync to the cloud.

## 3. Deploy for PC & Mobile (Vercel)

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. In **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Click **Deploy**.
5. Open your deployed URL on your desktop browser or phone and use **Add to Home Screen** / **Install App** to install it as a PWA.
