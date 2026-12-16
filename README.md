# LC Infovision: live air-quality monitor

**Status:** Live · [Open live](https://air.lcinfovision.com/)

An end-to-end IoT system that takes dust and weather readings from a sensor to a live public dashboard, with history and alerts.

<img src="images/air-live.webp" alt="Live dashboard with PM2.5, PM10, temperature and humidity" width="100%">

## What it does

- Serial collector on site reads the sensor, verifies checksums and recovers failed uploads
- Authenticated ingest API stores readings with freshness checks
- Public live dashboard with history charts; separate admin and customer views
- Scheduled alert checks every 5 minutes, with email alerts
- 30-day data retention

## Tech stack

Dust and weather sensor (serial), Cloudflare Workers, Cloudflare D1, JavaScript, Email alerts

## Architecture

```
Sensor ─serial─► on-site collector (checksum, retry queue)
                     │ HTTPS + device token
                     ▼
         Cloudflare Worker ingest API ─► D1
                     │
   Live dashboard · history · admin / customer views
   Cron (5 min) ─► alert rules ─► email
```

## Code samples

- `worker.mjs`: the Cloudflare Worker: constant-time token check, strict validation of every reading, ordered insert with 30-day retention, and the live/offline health rule used by the dashboard.
- `schema.sql`: the D1 readings table.

## My role

Designed and built end to end: requirements, architecture, backend, frontend, deployment and maintenance. I use AI coding agents (Claude, Codex) for speed and own the review and testing.

## Source code

The full source code is private. This repository shows what the project does, how it is built, and a few representative code samples.
A code walkthrough or temporary read access is available on request.

**Contact:** Virender Hooda · ilovevics143@gmail.com · [Portfolio](https://virender-portfolio.pages.dev) · [All projects](https://github.com/hooda143)

© Virender Hooda. All rights reserved. The code samples are shared for review only.
