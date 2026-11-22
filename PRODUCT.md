# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Desktop app: Electron (HTML/CSS/JS renderer in `app/renderer`). Website: static HTML/CSS/JS in `cloud/public`, served by a Cloudflare Worker.

## Users

PC gamers, Arabic-speaking first, also English: casual players who want to keep and send good moments to friends, content creators cutting TikTok/Shorts from their play, and competitive players reviewing their games. They use it at any time of day, usually with a full-screen game in front and the app in the background.

## Product Purpose

Rewynd is a free Windows game-clipping app: it keeps the last minutes of the screen and saves them when you press a shortcut or say a phrase, with every app's sound on its own named track, a built-in editor, and phone control on the same Wi-Fi. Success: you never miss a moment, and the app stays out of the way of the game.

## Positioning

A free game-clipping app that is light on the PC and fully in Arabic (simple standard Arabic), including Arabic voice commands.

## Operating Context

Runs in the tray while a full-screen game plays; shortcuts (Alt+F10 / Alt+F9 / Alt+F11, Ctrl+Shift+Z quick menu, Ctrl+Shift+X area screenshot), a corner notice over the game, voice phrases, phone page. The main window is opened to review, edit and share clips.

## Capabilities and Constraints

- No account, no ads, no watermark, no premium tier. Clips stay on the PC.
- Arabic is simple standard Arabic (never dialect) and must be fully correct; English is the second language.
- The names of third-party tools used inside the app, and of other clipping apps, must never appear anywhere (site, app, files).
- The owner deploys releases to GitHub himself; versions use small increments.

## Brand Commitments

Name "Rewynd" and the existing rewind-arrows icon (`app/assets/icon.png`). Copy is direct and short, no slogans. The app keeps its layout (icon rail, top bar with status and shortcut chips) and settings with a side menu; it keeps colour themes the user can pick.

## Evidence on Hand

Real app screenshots captured from the app renderer (`cloud/public/shots/`). A short screen video of a clip being saved is planned. No testimonials, user counts or press exist: never invent them.

## Product Principles

1. The game comes first: nothing Rewynd shows may get in the way of playing.
2. Light on the PC, and visibly so.
3. Arabic is a first-class language, not a translation.
4. Show the real app; claim only what it does.
