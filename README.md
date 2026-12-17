# Savings Tracker (web)

A web app to track your savings, bank and post office deposits, stocks and mutual funds in one place, with **live stock prices and mutual fund NAVs**. Amounts are in ₹ with Indian digit grouping (₹1,00,000).

Your data is stored in your own browser. The server only fetches public prices; it never sees your amounts.

## Features

- **Dashboard**: net worth, total gain, today's change in your stocks, allocation chart, 12-month savings chart, deposits maturing soon.
- **Bank & deposits**: savings accounts, FD, RD, time deposits, NSC, KVP, SCSS, MIS, Sukanya Samriddhi. The **post office is just another institution** (pick it from the list), not a separate section. FD / NSC / KVP values are estimated from rate and dates.
- **Stocks**: NSE and BSE holdings with live price, day change and gain/loss.
- **Mutual funds**: search any scheme by name, enter units, get the latest NAV from AMFI.
- **PPF, gold & other**: PPF, EPF, NPS, gold, silver, SGBs, real estate, crypto, cash and more.
- **Loans & liabilities**: home, car, personal, education loans and credit cards, subtracted from assets to give net worth.
- **Monthly savings log** with a goal line.
- **Export / import** settings and data as JSON (merge or replace), light/dark theme, adjustable refresh interval.

## Why this tech stack

| Choice | Reason |
|---|---|
| **Bun** | One tool for installing packages (`bun install`, fast), running scripts, running Next.js (`bun --bun next …`) and running the tests (`bun test`, no Jest/Vitest config). |
| **Next.js (App Router) + TypeScript** | One codebase for the UI and the small server routes that fetch live prices. Browsers cannot call Yahoo or AMFI directly (CORS), so a server route is required. Deploys to Vercel's free tier in one click. |
| **Local-first storage (`localStorage`)** | Private by default, no sign-up, no database to run. Export/import covers moving between browsers. |
| **AMFI `NAVAll.txt` for mutual funds** | The official, free, public file of every scheme's NAV. Updated once a day after markets close. |
| **Yahoo Finance chart endpoint for stocks** | The only free, key-less source covering NSE (`.NS`) and BSE (`.BO`). Prices are typically ~15 minutes delayed. |
| **No chart/UI libraries** | The charts are plain SVG and the styling is one CSS file, so there is almost nothing to maintain. |

Only three runtime dependencies: `next`, `react`, `react-dom`. Dev tooling is just TypeScript, Testing Library and happy-dom for the UI tests.

## Live data: what to know

- **Mutual funds (AMFI)** are reliable but end-of-day. The server downloads the ~2 MB file, caches it in memory for 30 minutes, tries a second AMFI host if the first fails, and serves stale data if both are down.
- **Stocks (Yahoo)** are **unofficial** and can change or throttle without notice. If a price can't be fetched, the holding is shown at cost with a warning, and the last known price is reused. Prices are cached on the server for 60 seconds.
- Real-time NSE/BSE data is a paid, licensed product. If you host this publicly for many users, or need real-time quotes, swap in a licensed provider: implement `QuoteProvider` in `src/lib/server/stocks.ts` and set `STOCK_PROVIDER`.
- Only symbols (e.g. `RELIANCE.NS`) and scheme codes are sent to the server.
- Prices are informational and not investment advice.

## Run locally

Requires [Bun](https://bun.sh) 1.2 or later.

```bash
# install Bun once
curl -fsSL https://bun.sh/install | bash                    # macOS / Linux
powershell -c "irm bun.sh/install.ps1 | iex"                # Windows (PowerShell)

bun install
bun run dev          # http://localhost:3000
```

| Command | What it does |
|---|---|
| `bun run dev` | Dev server (Next.js running on the Bun runtime) |
| `bun run build` / `bun run start` | Production build and server |
| `bun run typecheck` | TypeScript check |
| `bun run test` | All tests: `test:unit` (calculations, backup, API routes with mocked AMFI/Yahoo) and `test:ui` (add/edit/delete, live prices, export/import in a simulated browser) |

`bun --bun next …` makes Next.js run on Bun instead of Node. If you ever hit a runtime incompatibility, use `bunx next dev` / `bunx next build` / `bunx next start` to run Next on Node while still using Bun for everything else. Commit `bun.lock`.

## Deploy

**Vercel** (easiest): import the GitHub repo at vercel.com. It detects `bun.lock` and installs with Bun. Server routes run on Node by default, which works fine. **Any host with Bun or Node:** `bun run build && bun run start`. Optional settings are listed in `.env.example`.

## Build a desktop app (.exe)

`bun run package` turns the app into a folder you can double-click, with **nothing to install** on the target PC (no Bun, no Node):

```powershell
bun install
bun run package          # builds for the OS you are on (on Windows -> SavingsTracker.exe)
```

| Command | Output |
|---|---|
| `bun run package` | an app for the computer you run it on |
| `bun run package:win` | Windows x64 `.exe`, buildable from any OS |
| `bun run package:mac` / `package:linux` | macOS (Apple silicon) / Linux x64 |

Result: `dist/SavingsTracker/` containing `SavingsTracker.exe` (about 115 MB, it embeds the Bun runtime) and an `app/` folder (the bundled Next.js server, about 40 MB). **Keep them together**; zip the folder to share it.

**Don't have Windows or don't want to build locally?** Push the repo to GitHub, open **Actions > Build Windows app > Run workflow**, and download the zip from the run's *Artifacts*. Pushing a tag such as `v1.0.0` also attaches it to a release.

### How it works

1. `next build` with `STANDALONE=1` produces a self-contained server in `.next/standalone`.
2. `launcher/launcher.ts` is compiled with `bun build --compile` into the executable. When you run it, it:
   - starts the bundled server on `http://127.0.0.1:3737` (local only: nothing on your network can reach it),
   - opens it in a window (on Windows an Edge `--app` window with no tabs or address bar; elsewhere your default browser),
   - if the app is already running, just opens another window, and shows a clear message if port 3737 is taken by another program.
3. Close the console window (or press Ctrl+C) to quit; the server stops with it.

### Things to know

- **Your data lives in the browser's storage for that exact address** (`http://127.0.0.1:3737`). It is separate from the copy you see at `localhost:3000` during development, so use **Settings > Export** there and **Import** in the packaged app. The port is fixed on purpose: a different port would look like an empty app. Export backups regularly.
- Live prices need an internet connection; everything else works offline.
- The executable is **unsigned**, so Windows SmartScreen may say "unknown publisher" (More info > Run anyway), and some antivirus tools flag any compiled Bun program. Code-signing certificates cost money and are optional for personal use.
- To add an icon: `bun build --compile --windows-icon=app.ico …` (edit `scripts/package.ts`). To hide the console window add `--windows-hide-console`, but then quit from Task Manager.
- To update, rebuild with `bun run package` and replace the folder. Your data is untouched because it isn't stored in that folder.
- Prefer a normal installable app without any executable? Deploy to Vercel and use Edge/Chrome's **Install app** (the data then lives with that site). Electron or Tauri give a fully native window and file-based storage, at the cost of a larger project.

## Data storage and backup

Everything lives in your browser's `localStorage` under `savings-tracker:v1`. Clearing site data deletes it, and each browser/device has its own copy, so **export a backup now and then** (Settings & backup).

Backup file format (`Settings` and `Data` are each optional):

```json
{
  "app": "SavingsTracker",
  "version": 1,
  "exportedAt": "2026-12-17T10:30:00.000Z",
  "settings": { "monthlyGoal": 20000, "defaultCompounding": 4, "theme": "system", "autoRefreshMinutes": 5 },
  "data": {
    "savings": [], "deposits": [], "stocks": [], "funds": [], "otherAssets": [], "liabilities": []
  }
}
```

Import can **merge** (add new records, update ones with the same `id`) or **replace**. Invalid files, files from other apps and backups from a newer version are rejected without changing anything.

## How values are calculated

- **FD / NSC / KVP value** = `principal × (1 + rate/n) ^ (n × days/365)`, where `n` is compounding periods per year (default 4). Value today is capped at the maturity date. These are estimates; enter a *Current value* to override. Savings accounts, RDs, MIS and SCSS use the balance you enter.
- **Stock value** = quantity × live price. **Day change** = quantity × (price − previous close).
- **Fund value** = units × latest NAV.
- **Net worth** = deposits + stocks + funds + other assets − liabilities. Holdings with no live price yet are counted at cost.

## Project structure

```
src/
├─ app/                    pages (dashboard, savings, deposits, stocks, mutual-funds, other-assets, liabilities, settings)
│  └─ api/quotes, api/mf   server routes: live stock prices, fund search and NAVs
├─ components/             Shell, generic EntityPage (table + add/edit dialog), charts, lookup fields
└─ lib/
   ├─ calc.ts, backup.ts, format.ts   pure logic (unit tested)
   ├─ store.tsx, live.tsx             local storage state and live-price refresh
   └─ server/amfi.ts, stocks.ts       AMFI parser/cache, quote providers
launcher/, scripts/        desktop packaging: launcher.ts (becomes the .exe) and package.ts (bun run package)
tests/unit, tests/ui       bun test: calculations, backup, API routes (mocked upstream); UI flows (happy-dom)
```

## Known limitations / ideas

- Data is per browser. Multi-device sync would need a database (e.g. Supabase) and sign-in.
- No live gold price, no automatic SIP entries, no CSV or Excel import yet.
- One currency (₹), one profile.
- The stock feed is unofficial (see above).

## License

Add your preferred license (for example MIT) and a `LICENSE` file.
