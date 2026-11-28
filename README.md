# DawaiTime

DawaiTime (دوائی ٹائم) turns a photo of a handwritten prescription into a pharmacist-verified medicine schedule with Urdu voice alarms.

A patient (or a caregiver using the patient's account) photographs a prescription. The medicines are read automatically and the patient checks them. The patient then sends the prescription to up to five approved pharmacies. A pharmacist verifies each line, marks stock and prices, and replies. The patient reserves at one pharmacy and collects with a single-use QR code. The schedule becomes full-screen alarms that play an Urdu voice clip at each dose.

Pharmacies sign up with their license documents and only receive requests once an admin has approved them in the web admin panel.

## Repository layout

```
.
├── app/                Expo app (Android, TypeScript, expo-router)
│   ├── index.ts        Entry: registers the alarm background handler, then expo-router
│   ├── src/app/        Routes: (auth), (patient), (pharmacy), alarm
│   ├── src/services/   Data, alarms (Notifee), schedule parser, permissions
│   ├── plugins/        Config plugin: alarm sounds + lock-screen flags
│   ├── assets/audio/   Urdu alarm voice clips (see "Alarm voice clips")
│   ├── app.config.ts
│   └── eas.json
├── admin-web/          React + Vite: public page (/) and admin panel (/admin)
├── supabase/
│   ├── migrations/     SQL migrations (schema, RLS, storage, realtime, demo pharmacies)
│   ├── functions/      Edge Functions (Deno)
│   ├── demo/           demo-setup.sql (run by hand, not a migration)
│   ├── seed.sql        Medicine catalogue
│   └── config.jsonc
└── scripts/            Type generation and icon generation
```

## Prerequisites

- Node.js 20 or newer and npm
- A hosted Supabase project (we don't run Supabase locally and don't use Docker)
- An Expo account and the EAS CLI (`npm i -g eas-cli`) for Android builds
- An Android phone (Android 8 or newer)

## Setup

```bash
# from the repo root
npm install                 # Supabase CLI and the icon script's dependency
cd app && npm install && cd ..
cd admin-web && npm install && cd ..
```

Environment files:

```bash
cp .env.example .env                       # SUPABASE_PROJECT_REF
cp app/.env.example app/.env               # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
cp admin-web/.env.example admin-web/.env   # Supabase values + public page links and demo logins
```
 
Link the CLI to the hosted project (one time):

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
```

## Environment variables

| Where | Variable | Notes |
| --- | --- | --- |
| `.env` (root) | `SUPABASE_PROJECT_REF` | Used by `npm run types` |
| `app/.env` | `EXPO_PUBLIC_SUPABASE_URL` | Project URL from Dashboard > Project Settings > API |
| `app/.env` | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public anon key, safe to ship in the app |
| `app/eas.json` | `EXPO_PUBLIC_*` | Same values, used by cloud builds |
| `admin-web/.env` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Same values as the app |
| `admin-web/.env` | `VITE_APK_URL`, `VITE_APK_MIRROR_URL`, `VITE_DEMO_VIDEO_URL` | Public page; empty values hide that part (no APK link shows "Download link coming soon") |
| `admin-web/.env` | `VITE_DEMO_*_EMAIL`, `VITE_DEMO_*_PASSWORD` | Demo logins on the public page; the admin pair also shows on `/admin/login` |
| `admin-web/.env` | `VITE_HACKATHON_NAME` | Footer line "Built for … 2026 · Track 2: Healthcare" |
| Edge Function secrets | `GROQ_API_KEY`, `GROQ_MODEL` (optional, defaults to `qwen/qwen3.8-27b`) | Set with `npx supabase secrets set`, never in `app/` or `admin-web/` |

The service role key is only ever available inside Edge Functions (Supabase injects it). Never put it in the app or the admin website.

## Database

```bash
npm run db:push     # applies supabase/migrations and seed.sql to the linked project
npm run types       # regenerates src/types/database.ts in app/ and admin-web/ from the live schema
```

Never edit a migration that has already been pushed; add a new one instead.

To make someone an admin by hand, run this in the Supabase SQL editor after they have signed up (admin can never be chosen at sign-up):

```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'person@example.com');
```

## Demo accounts

1. In Supabase Dashboard > Authentication > Users, add three users (tick "Auto Confirm User"): a demo patient, a demo pharmacist and a demo admin.
2. Open `supabase/demo/demo-setup.sql`, put the three emails at the top, then paste the whole file into the SQL editor and run it.
3. Put the same emails and passwords in `admin-web/.env` (`VITE_DEMO_*`) so the public page shows them.

The script sets the roles, gives the patient a normal routine, and makes the demo pharmacist the owner of "Shifa Care Pharmacy (Demo)" in Lahore. That pharmacy stays a demo pharmacy: it appears in every search and replies "Verified" about 15 seconds after a request, so the whole flow can be tried alone. It is safe to run again.

## Edge Functions

```bash
npx supabase functions deploy <name> --use-api --no-verify-jwt
npx supabase secrets set GROQ_API_KEY=...          # optional: GROQ_MODEL=...
```

Functions: `admin-review`, `ocr-extract` (reads the photo with a Groq vision model), `send-request` (also schedules the demo pharmacies' automatic reply), `submit-reply`, `confirm-pickup`, `delete-prescription` (cancels open requests and a held reservation, then deletes the prescription, its photo and everything under it). Shared code lives in `supabase/functions/_shared/`.

The gateway JWT check is turned off per function in `supabase/config.jsonc` because it doesn't support the newer JWT signing keys. Every function verifies the caller itself with `supabase/functions/_shared/auth.ts`, so keep that call at the top of any new function.

## Running the app

The app uses native modules (Notifee, camera, audio), so it needs a development build rather than Expo Go.

```bash
cd app
eas build --profile development --platform android   # install the APK on your phone
npm start                                             # starts Metro for the dev client
```

Open the DawaiTime dev build on the phone and connect to the Metro server (same Wi-Fi, or scan the QR code). After changing `app.config.ts`, `plugins/`, the alarm clips or adding a native library, build a new development APK.

Checks before pushing:

```bash
cd app
npx tsc --noEmit
npx expo lint
npm test          # schedule parser unit tests
```

### Alarms

- Alarm times come from the patient's meal and sleep times (Profile). Reminders start from the Schedule screen and are kept 7 days ahead; they are refreshed whenever the app opens.
- On first sign-in the app walks through the phone settings alarms need (notifications, exact alarms, battery saver, full-screen alarms on Android 14+). The same screen is under Profile > Check alarm settings.
- "Test alarm in 1 minute" (Schedule screen and Alarms tab) schedules a real alarm, handy for demos.
- Caregivers add the people they look after (Profile > People I care for). Each scan is labelled with one of them, and that person's alarms say "Time to give Abu his medicine".
- "Stop reminders" in a prescription's ⋯ menu turns its alarm rows off and keeps the prescription and dose history.

### Language

Patients and caregivers can switch between English and اردو on the Welcome screen or in Profile; the choice is saved on the phone and applies at once. Pharmacy screens and the admin website stay in English. English text is in `app/src/i18n/en.ts` and every Urdu string is in `app/src/i18n/ur.ts`; components call `t('key')` from `useT()`. Medicine names, pharmacy names, addresses and pickup codes are never translated. Alarm notifications use the language that was active when they were scheduled; switching language in Profile reschedules them.

### Pickup codes

New reservations get `DT-1234` codes. Older `DY-1234` codes still work: the four digits are unique across both prefixes, and `confirm-pickup` accepts either. The QR payload prefix stays `dawaiyaad:pickup:`.

### Alarm voice clips

Put MP3 files in `app/assets/audio/` with these names: `alarm_morning.mp3`, `alarm_afternoon.mp3`, `alarm_evening.mp3`, `alarm_night.mp3`, `alarm_generic.mp3`. The config plugin copies them into the Android build. Missing files are skipped: the alarm then uses the phone's default alarm sound. Clips only take effect in a new build.

### App icon

```bash
npm run icons     # from the repo root; regenerates app/assets/images/*.png
```

## Preview APK (for testers and judges)

```bash
cd app
eas build --profile preview --platform android
```

This makes a release APK for 64-bit ARM phones only (almost every Android phone from the last several years), which keeps the download small. Code minification and resource shrinking stay off (see `app.config.ts`). When the build finishes, upload it as `DawaiTime.apk` and put its link in `VITE_APK_URL` (and a second host, such as Google Drive, into `VITE_APK_MIRROR_URL`).

## Website (public page and admin panel)

```bash
cd admin-web
npm run dev      # http://localhost:5173; public page at /, admin panel at /admin
npm run build    # production build in admin-web/dist
```

Deploying on Vercel: import the repository, set the root directory to `admin-web`, keep the Vite defaults (build `npm run build`, output `dist`), and add every `VITE_*` variable from `admin-web/.env` in the project settings. `vercel.json` rewrites all paths to the app so `/admin` works on refresh. Redeploy after changing a variable.

Only accounts whose profile role is `admin` can use `/admin`. Approve, ask-for-info and reject go through the `admin-review` Edge Function.

## Review needed before real use

- The medicine list and `demo_price` values in `supabase/seed.sql` are estimates for the demo. A pharmacist should review names, strengths, forms and prices.
- The Urdu text in `app/src/i18n/ur.ts` (all screens and alarms) and the recorded voice clips should be checked by a native speaker.
- The sample prescriptions in `admin-web/public/samples/` are made up for the demo.
