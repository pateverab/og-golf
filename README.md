# OG Golf

A clean, modern, mobile-friendly golf score tracking web application built with Next.js 15, TypeScript, and Tailwind CSS.

**OG Golf — Track. Improve. Own the Course.**

All data is stored locally in your browser using localStorage. No accounts, no servers, no external access.

## Features

- Add and manage golf courses (name, location, pars per hole), with edit
- **Hole maps (optional):** tap satellite imagery to set each hole's tee and green. Live Front / Center / Back yardages in yards after you tap **Enable yardages** (location is not requested at app start). Distances need GPS; the map needs internet. Scoring works fully offline
- **My Bag:** 13-club list with optional carry yards. When live center yardage and carries are set, the hole screen shows a labelled club suggestion adjusted for course elevation
- Add, edit, view, and delete players
- Automatic handicap / OG index calculation based on rounds played
- Start rounds with one or more players (18 holes, or front / back 9, any starting hole)
- **Fast scoring (default):** pick the hole score (starts on par), putts (start at 2), optional Drive: fairway? Left / Hit / Right on par 4s and 5s (tap again to clear; blank is not tracked), optional Penalty, then **Next**. A typical hole is 1–3 taps. The mode is chosen at Start Round and remembered
- **Detailed (optional):** Live stroke clicker, one player at a time: a huge **+1 Stroke** in the thumb zone, Undo, **+1 Penalty**, and **Hole Out**, which commits the score, jumps to the next player who hasn't scored, and moves to the next hole once everyone is in. Finish now saves the lie log and derived putts / GIR / FIR
- Player chips on multiplayer rounds show each player's live / holed-out state; tap one to switch whose clicker is shown
- **+1 Stroke needs a lie**: pick Tee, Fairway, Rough, Bunker, Green or Other first (stroke 1 starts on Tee; every later shot, putts included, needs a fresh chip). +1 Penalty, Undo and Hole Out never need a lie
- Hole-summary strip under the hole title: the selected player's last three holes plus **NOW** (par, score with circle / square marks, live "in play" count). Swipe it sideways for earlier / later holes and tap a hole to jump to it
- Big gold running **Total** (holes already scored) with vs par in the bottom bar, between Prev and Next
- Manual score entry as a fallback on any hole (fits in the same clicker area). Leaving the field empty keeps the hole unscored; **Set to Par** is the explicit way to record par
- Frozen hole screen on iPhone: during a round the hole view is one fixed, screen-sized frame (top bar, player chips, clicker, Prev / Next) with zero scrolling. It never slides, pans, rubber-bands, pinches, or pulls to refresh, and holes change only with the Prev / Next buttons or a tap on the hole strip (the strip is the only thing that scrolls sideways)
- **Card** button opens a contained overlay with the live leaderboard and a hole-by-hole score grid (tap a hole to jump to it); it is the only vertical scroller on the play view
- **Pause** on the hole screen asks "Leave this round?" with three choices: **Save & finish later** (keeps every score, nothing goes to history or stats), **Start this round again** (clears the scores and restarts on the round's starting hole with the same course and players), or **Quit and delete** (removes the round for good). Restart and delete each ask for a second confirmation inside the modal, with Back. Cancel, ×, Escape, or a tap outside change nothing. Cart lock still blocks Pause
- After Save & finish later, Home shows a short toast ("Round saved — tap Resume to keep playing") and the resume banner ("Round in progress at … · Hole N") with a big **Resume** button. The Rounds tab also shows a **Saved round · {course} · Hole n** card with Resume, including when history is otherwise empty. The saved round survives closing the app. A plain refresh or relaunch mid-round still goes straight back to the hole
- Keeps the screen awake during a round where the browser supports it (Screen Wake Lock)
- Live leaderboard during the round (total, vs par, position), inside the Card overlay
- Complete round history with official scorecard marks (circles for under par, squares for over par)
- Player stats with handicap trends over time
- Round export: PDF download, image share, and text “Share a Copy” (with clipboard fallbacks)
- Backup & restore via JSON (import confirms before overwrite). Export Backup and the automatic pre-WHS backup include the in-progress round; import restores it when this phone has none, and keeps the current in-progress round if one is already here. Older backups without an in-progress round still import
- PWA shell (installable on iPhone; Install CTA only on iOS Safari when not already installed)
- Two color schemes: **Clubhouse** (deep green + gold, the former dark mode) and **Sunlight** (high-contrast cream + deep green for bright outdoor light, the former light mode)
- Premium green + gold golf-themed design with large touch targets

## Tips

- **Cart lock:** tap the lock button on the hole screen to ignore stray taps while riding (press and hold the unlock pill for about a second to unlock). It stays on if the page reloads.
- On iPhone, Guided Access fully disables touches: Settings > Accessibility > Guided Access, then triple-click the side button in OG Golf and turn Touch off.

## Limitations

- iPhone lock screen and volume buttons cannot add strokes in the PWA. Keep the phone awake with OG Golf open to tap +1. Lock-screen volume scoring is not supported.
- Reading the hardware volume buttons or scoring from the lock screen would need a native iOS shell (for example Capacitor or Swift). OG Golf is a web app / PWA today and does not ship one.
- Keeping the screen awake depends on the browser: recent iOS Safari and installed PWAs honor it, older versions may still auto-lock (raise Auto-Lock in iOS Settings if so).
- Data lives in this browser's localStorage only. Clearing browser data or switching phones loses it unless you export a JSON backup.

## Hole maps and satellite imagery

OG Golf uses **Leaflet** with **Esri World Imagery**. No paid course database.

**Default (no key):**  
`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`  
Attribution is shown on the map. This public endpoint is enough to try setup on your phone. Esri's terms still apply: it is not a licensed production basemap, and tiles must not be harvested or redistributed.

**Production / $0 account:** create a free [ArcGIS Location Platform](https://location.arcgis.com/) account, make an API key with the Basemaps privilege, and set:

```bash
NEXT_PUBLIC_MAP_API_KEY=your-key
# optional overrides:
# NEXT_PUBLIC_MAP_TILE_URL=https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token={key}
# NEXT_PUBLIC_MAP_ATTRIBUTION=Tiles © Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community
```

Location Platform includes **2 million basemap tiles per month** free, then paid usage. A personal round of map setup is far below that. There is no monthly fee for this app itself.

The map lazy-loads only when you open **Set up hole map** or the hole **Map** button. Offline, the map says **Map needs internet**. Fast / Detailed scoring does not use the network.

Quito satellite tiles are real through zoom 19. The setup map overzooms those tiles up to zoom 22 so a green can fill the phone screen. After **Hole →**, an empty hole opens on the previous green at the same zoom.

Quito Tenis y Golf Club and Arrayanes Country Club start with a public map center and DEM elevation (editable on Edit course). Other courses ask you to center the map once.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Design

- Colors are semantic theme tokens: CSS variables in `app/globals.css` (`:root` = Sunlight, `.dark` = Clubhouse) exposed to Tailwind as `og-*` classes (`bg-og-surface`, `text-og-accent-text`, `border-og-plus-border`, …). Add or change colors there, not as hex values in components.
- Gold (`og-accent`) stays reserved for the +1 button, the Total and primary actions
- The exported scorecard image/PDF (`components/RoundScorecard.tsx`, `lib/roundExport.ts`) keeps its own fixed colors so exports look the same in either scheme
- Large touch-friendly controls optimized for quick score entry
- Clean, modern typography and spacing

## Single-player mode ("Me")

OG Golf is a personal app: every new round is just you.

- **Me profile.** Set it up once on Home (name and starting OG index); edit it any time from the Me card. If you already have players, Me is picked automatically: a player whose first name or nickname is "Patricio" (the one with the most rounds if there are several), otherwise the player with the most rounds, otherwise the first player. The choice is remembered on this device (`og-golf-me-player-id`).
- **Start New Round** goes course → 9/18 → nine / starting hole → play. There's no player picker, and Hole Out moves to the next hole.
- **Old multiplayer rounds** stay in history as read-only, showing your score first. Everyone else's scores are kept in the data, in exports and in backups. A saved multiplayer round in progress resumes with only your clicker, and Finish needs only your holes.
- The multiplayer UI is still in the code behind `MULTIPLAYER_ENABLED` in `lib/features.ts` (off).

## Data

Everything lives in browser localStorage. Clearing your browser data will remove all courses, players, and rounds. Use **Backup & Restore** to export or import a JSON backup. If a save to this phone fails, OG Golf shows **Not saved on this phone — Back up now** and hides "Saved locally" until writes succeed again.

## Future Ideas

- Real course lookup via API (currently manual + suggested templates)
- CSV export
- Cloud sync / multi-device accounts
- Deeper analytics (per-hole tendencies, course difficulty)

Built for golfers who want fast, beautiful, private score tracking.

Tagline: **OG Golf — Track. Improve. Own the Course.**
