# CLAUDE.md

Exercise Bot 4000: a personal fitness "pick list" web app. Static site, no backend, single user. Hosted on GitHub Pages at `/c-test7/`.

## Stack
- Vite + Preact + TypeScript (strict). No router library, no state library.
- Vitest for unit tests of pure logic in `src/lib/`.
- Fonts are self-hosted via `@fontsource` (Oswald for display, Barlow for body). Don't add Google Fonts links.

## Commands
- `npm run dev` – dev server
- `npm test` – unit tests (run before every commit)
- `npm run build` – `tsc --noEmit` then `vite build` (run before every commit)

## Layout
- `src/data/` – editable content: `library.ts` (built-in activities), `categories.ts`, `plans.ts` (training plans) and `rosettes.ts` (awards). Keep content out of UI code.
- `src/lib/` – pure, tested logic (dates, storage, migrations, targets, spacing, sessions/logs, activities/favourites, paces, workouts, plans, stats, rosettes, calendar files (`ics.ts`), backup, number parsing, chart ticks). No DOM or Preact imports here, except `storage.ts`, which takes a `Storage` argument so tests can pass a fake.
- `src/route.ts` – hash routing (`#/`, `#/plan`, `#/library`, `#/paces`, `#/stats`, `#/settings`). No router library.
- `src/views/` – one component per tab. `src/components/` – shared pieces. Modals use `Sheet` (native `<dialog>`); `app.tsx` owns which one is open.
- State lives in `app.tsx` and changes through `update(fn)`, where `fn` is a pure `AppData → AppData` function from `src/lib/`.
- `src/download.ts` – saves a text file (backups, calendar files). `src/components/UpdateBanner.tsx` registers the service worker.
- `src/styles/tokens.css` – all colours. `app.css` – layout. `components.css` – everything added since.

## Conventions
- **British English** everywhere: UI text, comments, docs ("colour", "favourites", "kilometre").
- Plain, direct UI copy. No exclamation marks or marketing tone.
- Dates are local `YYYY-MM-DD` strings. Weeks run Monday to Sunday. Use the helpers in `src/lib/dates.ts`; don't do date maths with milliseconds.
- Sessions store a `snapshot` of the activity (title, short, category, legs, neck) so history survives library edits. Logic such as targets and spacing reads from the snapshot, not from the library.
- Activity `id`s are permanent. Never rename one in `library.ts`. Custom activity ids start with `custom-`, and deleted ones are kept with `deleted: true` so past sessions still resolve.
- Number inputs use `inputMode="decimal"` text fields parsed by `src/lib/numbers.ts` (accepts "5,2"), and times use `parseTime` (accepts "22:45" or "22.45"), because phone number pads may lack ":".
- Runs carry a structured `workout` (steps and repeats, `src/lib/workout.ts`) and `coaching` notes. Show an activity with `ActivityDetails`, so the library and planned sessions stay the same. Paces in steps are zones, never fixed numbers.
- Starting a plan writes real sessions for the whole block. A plan run's `activityId` is `<plan id>/<week>/<slot>`, resolved by `planActivity`; `session.plan` records where it came from and survives moves and swaps. Weekly targets come from `targetsForWeek(data, monday)`, never straight from Settings, and paces on a dated session from `pacesOn(data, date)` so goal pace is right.
- `src/lib/intervals.ts` turns a run into Intervals.icu’s workout text, and `src/lib/intervals-client.ts` sends it straight from the browser (their API allows cross-origin requests). Digits in a step’s name would be read as a length or target, so names leave them out.
- YouTube links (`youtubeId`) show as `VideoEmbed`: a still first, with the player loading only on tap.
- The app was called "Training week" until January 2027. The storage keys, backup marker and file name, calendar ids and Intervals.icu ids still use `training-week`; changing them would lose people’s data or make duplicates.
- Plan long runs are category `easy` with `long: true`. Both day layouts must give no spacing warnings; a test checks this.
- Weekday runs must fit in 60 minutes; a test checks every library run except the long run.
- On the Week tab, a session's circle marks it done or undoes it, and its name opens it. Don't make the name mark it done again.
- Category colours come from CSS custom properties `--easy`, `--spice` and so on. Set `--c` on an element to theme it by category. Any new colour must meet WCAG AA in light and dark.
- Charts are plain SVG in `src/components/Charts.tsx`: single series only (never two y-axes), hover and keyboard tooltips, and a "Show as a table" view. Category colours fail colour-blind separation as a chart palette (rust and brown are close), so any chart by category must label every mark with its name.
- Accessibility: real `<button>`s, visible `:focus-visible`, `aria-pressed` and `aria-expanded` where relevant, and respect `prefers-reduced-motion`. Mobile-first, with 40px+ tap targets.

## Data and storage
- One JSON document in `localStorage` (`training-week:data`), shaped as `AppData` in `src/types.ts`.
- **Changing the data shape:** bump `CURRENT_VERSION` in `src/lib/migrations.ts`, add a migration from the previous version, and add a test. Never edit an old migration. `normalise()` fills defaults for optional fields.
- If stored data fails to load, the app must not save over it.
- The Intervals.icu API key and the ids of sent runs live in their own `localStorage` entry (`training-week:intervals`), outside `AppData`, so the key never gets into a backup. Keep it that way.
- The repo is public. Never commit personal data (race times, logs), exported backups, or names or identifying details in library text. Defaults in code must be empty.

## Offline (PWA)
- `vite-plugin-pwa` in `vite.config.ts` generates the manifest and a Workbox service worker that precaches the whole build, fonts included.
- `registerType: "prompt"`: a new version waits until the user taps Reload in `UpdateBanner`. Don't switch to auto-reload; it could drop a half-filled form.
- Icons live in `public/icons/` and are rendered from `logo.svg` (the robot). The maskable icon keeps the robot inside the central 80%. The Bass Moultapps peacock is the maker’s logo and appears only in About.
- If you add a new kind of static file, check it's covered by `workbox.globPatterns`.

## Roadmap (agreed December 2026)
A Runna-style coach, one release per phase: 1 structured workouts, 2 plans (12-week 10km block, movable days, plan or pick-list mode), 3 runs sent to a Garmin watch through Intervals.icu, 4 suggestions and race predictions (the user approves every change), 5 progressive strength, 6 5km and half marathon blocks. The start date, long-run day and equipment are the user’s settings, stored in the browser.

## Deploy
- `.github/workflows/deploy.yml`: PRs build and test only. Pushes to `main` deploy to Pages.
- Work happens on a feature branch. When it is finished and the tests and build pass, fast-forward `main` to it and check the deploy. Don't open PRs or ask the user to merge them.
