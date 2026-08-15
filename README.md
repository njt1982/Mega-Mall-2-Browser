# Mega Mall 2 Browser

A fast, searchable planning companion for **Mega Mall Story 2**.

## Features

- Browse and filter all structures and store combos.
- Search all staff and rank specialists against the active floor plan.
- Track unlocked structures on the current device.
- Create multiple named floor plans with floor-compatibility warnings.
- Detect activated combos automatically and suggest combos that are one shop away.
- Store plans locally without an account or backend.
- Share compact floor-plan links that import directly into another browser.
- Install the app for offline use on supported desktop and mobile browsers.

## Local development

```bash
npm install
npm run data:update
npm run data:validate
npm run dev
```

`npm run data:update` fetches the current Structures, Combos, and Staff tables from the Kairosoft Wiki and normalises them into static JSON. The generated files are committed so the deployed site has no runtime dependency on Fandom. Every production build runs `data:validate` before compiling.

## Data and attribution

The app's factual dataset is adapted from the [Kairosoft Wiki](https://kairosoft.fandom.com/wiki/Mega_Mall_Story_2), whose community content is available under [CC BY-SA](https://www.fandom.com/licensing). Any corrections should ideally be made upstream and then re-imported.

Mega Mall Story 2 is © Kairosoft. This unofficial fan project is not affiliated with or endorsed by Kairosoft. Game artwork is deliberately not included.

## GitHub Pages

The included workflow builds and publishes the app whenever `main` is pushed. After creating the repository, open **Settings → Pages** and choose **GitHub Actions** as the source.
