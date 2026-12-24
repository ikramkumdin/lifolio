# Lifolio

**Your life. Your wishes. Your experiences.**

![Lifolio: wishlist, hobbies, projects and memories](docs/lifolio-cover.jpg)

A personal web app for the things you want, the hobbies you love, the projects you're building and the memories you make. Install it on your phone's home screen. Everything stays on your device.

## What's inside

- **Home**: welcome banner with your own photo, totals, overall progress, your journey, current focus, recent activity, a thought for the day, year in review and a *Surprise me* picker.
- **Wishlist**: price, savings progress, link, *Want → Saving → Purchased / Experienced*.
- **Hobbies**: practice sessions, hours, weekly streak, skill level, milestones.
- **Projects**: milestones that drive progress, budget and spending.
- **What I gained**: when you finish something, write what you learned, the skills and memories, how you felt, a rating and whether you'd do it again.
- **Memories**: finished items as polaroids, plus a photo wall.
- **Timeline**: everything you started, finished and logged, month by month.
- **Statistics**: year in review, time practised, money spent and saved, categories, 12 achievements.
- **Notes & photos** on every item, with a before & after slider.
- **Themes**: sage & ivory or lavender & ivory.
- **Backup**: download a single file with all your items and photos; restore it on any device.

## Tech

Vite + React + TypeScript. Data in IndexedDB (photos as blobs, resized on the phone). Service worker for offline use, web app manifest for installing. No server, no account.

```bash
npm install
npm run dev
npm run build
```
