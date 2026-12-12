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

## Steps from the Google Health app (optional)

GymLit reads your daily steps from the Google Health API. This is the same data you see in the Google Health app (the former Fitbit app).

1. In [Google Cloud Console](https://console.cloud.google.com), create a project and enable the **Google Health API**.
2. Under **Google Auth Platform**, configure the consent screen:
   - User type: External, publishing status: **Testing**.
   - Add your own Google account under **Test users**.
   - Add the scope `https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly`.
3. Under **Clients**, create an OAuth client of type **Web application** with this authorised redirect URI:
   `https://<your-app>.vercel.app/api/google/callback`
4. In Vercel, add the env vars `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then redeploy.
5. In the app, go to **⚙ Settings › Connect Google Health** and sign in. On the "Google hasn't verified this app" warning, tap Continue.

Steps then sync each time you open the app. Google may expire the access while the project is in Testing mode; if so, tap **Reconnect**.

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

## Beta tester (one person)

Lets one friend use the app on their own phone, with their own passcode and a hard monthly AI budget.
Their data stays on their phone, like yours.

1. **Anthropic Console → Workspaces → Create workspace** "GymLit beta". Open it and set a **monthly limit** (e.g. $5).
2. In that workspace, **create an API key**.
3. **Vercel → Project → Settings → Environment Variables**, add:
   - `BETA_PASSCODE` – a passcode for your friend (different from yours)
   - `BETA_ANTHROPIC_API_KEY` – the key from step 2
4. **Redeploy** (Deployments → ⋯ → Redeploy).
5. Send your friend the link and the passcode. They open it in Chrome → ⋮ → *Add to Home screen*, go through the setup, and enter the passcode in the last step (or later in Settings).
6. Optional, for Google Health steps: **Google Cloud → Google Auth Platform → Audience → Test users** → add your friend's Gmail.

To end the beta, delete `BETA_PASSCODE` in Vercel and redeploy (or disable the key in the Console).
