# RawwConnectionBeatz — V6.1 Visualizer Store

Where raw energy becomes sound.

This is the editable React + Vite storefront, with 95 user-provided 26-second
MP3 beat previews, beat-synchronized equalizer data, responsive genre browsing,
apparel concept merchandise, and simulated licensing and custom project flows.

## Local development
Use Node 22 (see .mise.toml) and pnpm 10.34.3.
```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
pnpm preview
```
The Vite build outputs `dist/`. Static media is self-contained under `public/`.
This repository intentionally contains preview audio, rather than full masters
or stems. It excludes private production catalog/audit CSVs from the archive.

## Figma Make
Use Figma Make's **Clone from GitHub** flow to clone this repository's main
branch into a new Make project. Authorize the Figma GitHub app for this
repository first. The existing Vite build, source and site metadata are
included; allow the Make agent to configure the environment if required.
Work in feature branches and review changes before merging into main.
The original published Make site is not changed by a GitHub push.

## Catalog and visualizer
`src/catalog.ts` contains suggested genres and estimated BPM/key.
`src/visualizerData.ts` contains the 25 fps audio-derived spectral and onset
traces. With Python, NumPy and FFmpeg installed, regenerate after changing
samples using:
```sh
python tools/generate_visualizer_data.py --project-root .
```

## Launch readiness
The checkout is a demo: no payments are processed; project briefs download
locally instead of transmitting inquiries. Prices, catalog metadata,
commercial licenses, inventory, shipping, tax, and fulfillment require review
before accepting real orders. No commercial rights are granted by this demo.
