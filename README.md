# GymLit — personal app

My own installable fitness app (PWA): workouts, plans, nutrition, schedule and progress.
Built with Vite + React, from the GymLit Mobile design.

- **Fast and offline.** All data lives on the phone (IndexedDB), so nothing waits on a server. It works in the gym with no signal.
- **Private.** There's no login and no database, and nobody else's data is involved. Use **Settings › Download backup** now and then.
- **AI meal logging.** Describe a meal ("3 boiled eggs and toast", Greek works too) and it is split into items with kcal and macros. Requests go through a small serverless function, `api/parse-meal.js`, so the API key never reaches the phone.

## Put it online (Vercel, free)

1. On [vercel.com](https://vercel.com), go to **Add New › Project**, import `george1411/gymlit-app`, and click **Deploy**. No settings needed: Vercel detects Vite.
2. In **Project › Settings › Environment Variables**, add:
   - `ANTHROPIC_API_KEY`: your key from console.anthropic.com
   - `APP_PASSCODE`: any secret phrase you choose
   - optional: `ANTHROPIC_MODEL` (default `claude-haiku-5-5`)

   Then **Redeploy** so the variables take effect.
3. Every `git push` to `main` redeploys automatically.

## Install on Android

1. Open your Vercel URL in **Chrome** on the phone.
2. Tap **⋮ › Add to Home screen › Install**. It installs as a real app with its own icon, full screen, and no browser bar.
3. Open GymLit, then go to **⚙ Settings › AI passcode** and enter your `APP_PASSCODE`.

Updates install themselves the next time you open the app.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173  (AI needs `vercel dev` instead)
npm run build
```

## How "today's workout" works

- Mark a plan as **active** in Workout › Plans.
- **Weekly:** each weekday maps to a day of the plan.
- **Fixed (30 days):** day 1 is the day you activated the plan.
- **Rotating split:** the cycle moves on only after you log a workout. A skipped day or **Rest today** pauses it, so you always pick up where you left off.
