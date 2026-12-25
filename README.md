# adarshk47.github.io

Personal site of Adarsh Kumar: https://adarshk47.github.io/

- `index.html`: the whole page
- `assets/`: resume PDF, app icons and fonts (Barlow, SIL Open Font License)
- `app-ads.txt`: ad seller records for the Master G app. Do not move or delete it.

## 3D car and driving game

The source is in `src/`. Bundle it with `esbuild src/inside.js src/drive.js --bundle --minify --splitting --format=esm --outdir=assets --chunk-names=three-car-[hash]` after `npm i three esbuild`. The game is `drive.html`. It uses three.js (MIT licence).
