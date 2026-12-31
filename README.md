# RF Spectrum & Antenna Propagation Workbench

Precision RF engineering workbench with Smith chart impedance matching, antenna radiation patterns, Friis link budgets, Fresnel clearance and transmission-line attenuation.

**Browser app:** https://clayfolks.github.io/rf-antenna-workbench/

**Pro:** $4.99 one-time, lifetime license.

## Languages and tech stack

| Component | Languages & Technologies |
| --- | --- |
| Browser workbench (PWA) | TypeScript, HTML5 Canvas, CSS3, JavaScript |
| REST API & RF link-budget engine | Go (go/, standard library only) |
| Band allocation | SQL (sql/band_allocation.sql), JSON |

## Features

- Interactive Smith chart with constant-resistance and reactance circles, optional admittance overlay, VSWR circle, |Gamma|, VSWR, return loss and mismatch loss.
- Two-element L-network matching solutions with component values and matching trajectory.
- Polar and rectangular radiation patterns for the half-wave dipole, Yagi-Uda and phased array with element count, spacing and beam-steering sliders; directivity, beamwidth and front-to-back ratio.
- Friis link budget with fade margin, Fresnel-zone and path-clearance profile with earth bulge, coax and rectangular-waveguide attenuation, SQL band-allocation table.

### Pro

- Alternate L-network topologies.
- Yagi-Uda and phased-array pattern analysis.
- Full band-allocation table.
- CSV and JSON link-budget export.

## Activation

Click **Unlock Pro**, paste your CF-RFW-... license key or a ClayFolks All-Access Pass key, and click **Activate**.

## Running locally and testing

```bash
python3 -m http.server 8000 --directory web

# Go REST API
cd go && go build -o rf-api . && ./rf-api --port 8789
# /link-budget /smith /fresnel /coax /pattern

# Band plan
sqlite3 bands.db < sql/band_allocation.sql

# Rebuild the browser app from TypeScript
npm run build

# Tests
npm test
```

Publish the contents of the web/ directory to GitHub Pages. Do not commit the local license key files in store/.

## License

MIT - Copyright (c) 2026 ClayFolks.
