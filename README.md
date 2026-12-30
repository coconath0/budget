# Budget

A personal budgeting tracker that answers one question first: how much is safe to spend until payday?

Everything is stored in your own browser. There is no account and no server.

Future features: Letting user make their account and be able to access anywhere!

## Getting started

Needs Node 22.12 or newer.

```
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app for development |
| `npm run build` | Type-checks and builds into `dist` |
| `npm run preview` | Serves the built app |
| `npm test` | Runs the budget calculation tests |

## Features

- **Dashboard:** safe to spend, cash flow, next bill and net worth, with charts, on one screen without scrolling
- **Log Spend:** one-tap buttons for things you buy often, or a short form
- **Transactions:** search, filter, edit and delete
- **Bills:** due dates, autopay labels and Mark Paid
- **Income:** paydays, one-off income and pay period settings
- **Envelopes:** a monthly amount for each spending category
- **Goals & funds:** savings goals and sinking funds
- **Accounts:** balances, debts and moving money between accounts
- **Start fresh, Backup and Restore:** at the bottom of the sidebar

## How safe to spend works

```
Carryover + Income - Bills - Envelopes - Goals - Spent = Safe to spend
```

- **Carryover** is what was left from before. By default it is what was in checking before the period started, less money already held for split bills. Use the pencil on the dashboard to set your own amount for a period.
- **Income** is what has arrived plus paydays still to come in the period.
- **Bills** is what has been paid plus what is still due. Overdue bills count in the current period.
- **Split bills** count as an even part per paycheck instead: a monthly bill is divided by 4 when paid weekly, or by 2 when paid every 2 weeks. Turn this on per bill in the Bills tab. It applies to pay periods, not the Month view.
- If checking can't cover the result, the dashboard says how much it is short.
- **Envelopes** is only the money *not used yet*. Used envelope money is already in Spent, so nothing counts twice.
- **Goals** is the planned amount, or what you actually added if that is more.
- In a pay period, monthly envelope and goal amounts are scaled down. Two weeks gets 12/26 of the month.

## Data and storage

- Data is saved in `localStorage` under `budget:state`. Clearing the browser's site data deletes it, so download a backup now and then.
- Each browser and each web address has its own data. Use Backup and Restore to move it.
- Money is stored in whole cents and dates as `YYYY-MM-DD`.
- The first visit loads sample data. **Start fresh** clears it.

## Design notes - Based on Pinterest palette

| Colour | Hex | Used for |
| --- | --- | --- |
| Abyssal Anchorfish Blue | `#1B2632` | Sidebar |
| Blue Fantastic | `#2C3B4D` | Text, headings, income |
| Palladian | `#EEE9DF` | Page background |
| Card | `#F8F6F1` | Cards |
| Oatmeal | `#C9C1B1` | Borders, progress tracks |
| Burning Flame | `#FFB162` | Active tab, main button, highlights |
| Truffle Trouble | `#A35139` | Spending, bills, alerts |

The colours are defined once, in `src/index.css`. Two more, `muted` and `steel`, are derived from Blue Fantastic for small text and a fourth chart colour.

The no-scroll layout applies from 1180 x 660. Smaller windows and phones stack the cards and scroll.

## Project layout

```
src/
  types.ts       Data types
  data/          Categories and sample data
  lib/           Dates, money, budget calculations, state changes, storage
  state/         Shared app state, undo and saving
  components/    App shell, forms, tables and dashboard cards
  views/         One file per sidebar tab
```

Built with React, TypeScript, Vite, Tailwind CSS, Recharts and Lucide.
