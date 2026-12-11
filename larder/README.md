# Larder: your personal recipe box

A Stashcook-style app for saving recipes from anywhere, planning meals and building a shopping list.
It's plain HTML/CSS/JS with no build step and no account. Your data stays on your device (browser storage).

## Features

- **Save from a link.** Paste any recipe URL and Larder pulls out the title, photo, times, servings,
  ingredients and steps (reads schema.org Recipe data, which almost every recipe site publishes,
  with fallbacks for other pages).
- **Save from text.** Paste a recipe from a message, a note or a cookbook, or write one from scratch.
- **Share into the app.** Once installed on Android, use the system share sheet from Chrome, Instagram and so on.
  On desktop, use the bookmarklet in Settings.
- **Scale servings.** Quantities rescale with tidy fractions (1½ cups, ⅓ tsp, 450 g).
- **Cook mode.** Big step-by-step text, swipe or arrow keys, keeps the screen awake, ingredients highlighted,
  and one-tap timers detected from the step ("simmer for 10 minutes").
- **Meal planner.** A week view with breakfast, lunch, dinner and snack. "Shop this week" adds every planned meal to your list.
- **Shopping list.** Merges duplicate ingredients, sorts them by supermarket aisle, tick-off as you shop, share or copy the list.
- **Organise.** Tags, favourites, search across ingredients, sort by quickest or most cooked, notes, "I made this" log.
- **Backup.** Export and import JSON. Works offline, light and dark mode.

## Run it

Serve the folder with any static server:

```bash
cd larder
python3 -m http.server 8000
# open http://localhost:8000
```

## Put it on your phone

Host the `larder/` folder anywhere static: GitHub Pages, Netlify, Cloudflare Pages.
With GitHub Pages turned on for this repo, it lives at `https://<you>.github.io/code_dojo/larder/`.
Then:

- **iPhone:** Safari → Share → *Add to Home Screen*
- **Android:** Chrome → ⋮ → *Install app*

## About link import

Browsers don't let a web page read other websites directly (CORS). Larder first tries the page
directly, then falls back to public CORS relays (allorigins, corsproxy.io, codetabs). Only the
recipe URL is sent to them. For more reliability or privacy, run your own relay and set it in
Settings → *Custom relay* (`https://your-relay/?url={url}`).

## Files

```
index.html            app shell + tab bar
css/styles.css        all styling
js/app.js             views, state, planner, list, cook mode
js/parse.js           ingredient parsing/scaling, aisle sorting, recipe extraction
js/samples.js         two starter recipes
sw.js                 offline cache
manifest.webmanifest  install + share-target config
```
