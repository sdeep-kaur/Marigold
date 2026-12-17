# Marigold

A private cycle tracker and daily safety check-in, built to be installed on a phone like any
other app — with everything it stores staying on that phone.

## Why

Most period-tracking apps are free because the data they collect is the product: synced to a
server, sometimes sold or shared with advertisers and data brokers. Marigold is built the
opposite way. It has no server, no account, no sync, and no analytics of any kind. There's
nothing for the page to send even if it wanted to — check the code.

## What it does

- **Cycle prediction** — logs period start dates and predicts the next one with a weighted-trend
  model: recent cycles count more than old ones, and a simple linear trend catches a cycle that's
  gradually lengthening or shortening, instead of just averaging everything flat.
- **On-device insights** — surfaces which symptoms show up most in the days before a period,
  computed from your own logged entries only.
- **Daily safety check-in** — a one-tap "I'm safe today" that blooms a petal on a monthly
  flower (it never marks a missed day as a failure, and starts fresh each month), plus a
  private journal entry space.
- **Quick exit** — instantly swaps the whole app for a plain weather-style decoy screen; tap the
  cloud icon to come back.

## Stack

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies. That's a deliberate
choice, not a shortcut: the whole privacy claim rests on there being no third-party code running
on the page, which is easiest to verify when there isn't any.

A `manifest.json` and service worker (`sw.js`) make it installable as an offline-capable PWA.

## Running it locally

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` (or that address on a phone on the same network) and, from the
browser's menu, add it to the home screen.

## Data and privacy

Everything — cycle dates, symptoms, check-ins, journal entries, settings — is stored only in the
browser's `localStorage` on the device it's used on. Clearing the browser's data erases it
permanently; there's no backup, by design.
