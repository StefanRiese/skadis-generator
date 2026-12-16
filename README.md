<p align="center">
  <a href="https://stefanriese.github.io/skadis-box-generator/"><img src="public/logo.svg" alt="Skadis Box Generator logo" width="120" height="120"></a>
</p>

# Skadis Box Generator

[![Deploy to GitHub Pages](https://github.com/StefanRiese/skadis-box-generator/actions/workflows/deploy.yml/badge.svg)](https://github.com/StefanRiese/skadis-box-generator/actions/workflows/deploy.yml)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-d9661a?logo=github)](https://stefanriese.github.io/skadis-box-generator/)
[![Version](https://img.shields.io/github/package-json/v/StefanRiese/skadis-box-generator)](CHANGELOG.md)
[![Last commit](https://img.shields.io/github/last-commit/StefanRiese/skadis-box-generator)](https://github.com/StefanRiese/skadis-box-generator/commits/main)
[![Issues](https://img.shields.io/github/issues/StefanRiese/skadis-box-generator)](https://github.com/StefanRiese/skadis-box-generator/issues)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Parts: CC BY 4.0](https://img.shields.io/badge/clip%20parts-CC%20BY%204.0-lightgrey)](https://creativecommons.org/licenses/by/4.0/)
![Made for](https://img.shields.io/badge/made%20for-IKEA%20SK%C3%85DIS-0058A3)
![Output](https://img.shields.io/badge/output-STEP%20%7C%20STL%20%7C%203MF-lightgrey)
![Built with](https://img.shields.io/badge/built%20with-replicad%20%2B%20three.js-555)

A parametric box for the IKEA SKÅDIS pegboard that runs in your browser. You set the size and
the front slot, see a 3D preview, and download STEP, STL or a print-ready 3MF. The box hangs on a
twist T-clip that sits in a clip seat above the back wall.

**Live:** https://stefanriese.github.io/skadis-box-generator/

| Light mode | Dark mode |
|---|---|
| [![Screenshot of the Skadis Box Generator in light mode: parameter panel on the left, 3D preview of a box with the T-clip on the right](docs/screenshot.png)](https://stefanriese.github.io/skadis-box-generator/) | [![Screenshot of the Skadis Box Generator in dark mode](docs/screenshot-dark.png)](https://stefanriese.github.io/skadis-box-generator/) |

The page follows your system's light or dark setting.

All geometry is computed in your browser by OpenCascade (WASM, via [replicad](https://replicad.xyz)).
Nothing is uploaded.

## Features

- Box size, walls, floor, corner radius and bottom rounding are adjustable
- Optional open U-slot in the front: width, depth, position and rounding are adjustable
- One or more clip seats, spaced on the 40 mm SKÅDIS pitch
- The box interior and the space above it stay clear of the clip seat and the T-clip,
  both inserted and turned 90° to lock
- The box sits in front of the board on a pad that is as wide as the clip seat, with rounded inner corners
- A clearance check (`npm test`) runs on every deploy and verifies the gaps around the clip
- The page URL holds every value you changed, so you can share a box as a link
- Downloads:

  | Button | File |
  |---|---|
  | Print plate | `.3mf` with the box and T-clip(s) as separate objects (PrusaSlicer) |
  | Box | `.step` / `.stl` |
  | T-clip | `.stl`, lying flat for printing |
  | Assembly | `.step` with the box and the inserted T-clip(s), for checking the fit |

## Parameters

Only the size and the front-slot switch are shown at first. Everything else is under **More settings**, which opens
automatically when a shared link changes one of those values.

| Group | Parameter | Default | Description |
|---|---|---|---|
| Size | Width / Depth / Height | 66 / 66 / 53 | Inside (open) size of the box in mm; walls, floor and the pad behind the box come on top |
| Options | Front slot | on | Switch the front U-slot on or off (off = closed box) |
| Box | Wall / Back wall / Floor | 2 / 2 / 2 | Thicknesses |
| Box | Corner radius | 6 | Outer radius of the vertical corners |
| Box | Bottom rounding | 1 | Rounding of the bottom outer edge (0 = off) |
| Front slot | Width / Depth from rim | 30 / 30 | Slot size |
| Front slot | Offset X | 0 | Sideways shift of the slot |
| Front slot | Bottom radius / Top rounding | 5 / 3 | Rounding of the slot's bottom corners and of its top edges |
| Clip | Clip seats / Spacing | 1 / 40 | Number of clip seats and the spacing between them |
| Clip | Height above rim | 15 | Height of the clip seat's center above the rim (minimum: seat radius 14.14 + clearance) |
| Clip | Pad corner rounding | 3 | Rounding of the inner corner between box and pad |
| Clip | Clearance | 0.5 | Minimum gap around the clip seat and the T-clip |

## Development

Requires Node.js 22+.

```bash
npm install
npm run dev       # local dev server
npm test          # builds three test boxes in Node and checks the clearances
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
```

### Project layout

| Path | Contents |
|---|---|
| `index.html`, `src/main.js`, `src/style.css` | Page, parameter form, three.js preview, downloads |
| `src/worker.js` | Web worker: loads OpenCascade, builds the model, exports files |
| `src/model.js` | The parametric model and its parameter definitions |
| `src/threemf.js` | 3MF writer (separate object per part) |
| `parts/` | Clip seat and T-clip STEP files (used unchanged) |
| `test/model.test.mjs` | Node check of the model |
| `python/` | Original CadQuery version (reference, run from the command line) |
| `.github/workflows/deploy.yml` | Builds, tests and deploys to GitHub Pages |

### Deploying

Every push to `main` builds and tests the site, then deploys it to GitHub Pages.
One-time setup: in the repository, go to **Settings → Pages → Build and deployment**
and set **Source** to **GitHub Actions**.

### Python reference version

```bash
cd python
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python skadis_box.py width=90 slot_width=40
```

## Coordinate system

X = width, Y = depth (0 = the board, +Y towards the front), Z = up. Units are mm.

## Third-party parts and licenses

- `parts/clip-seat.step` and `parts/t-clip.step` come from the
  [Skadis T-Clip System](https://www.printables.com/model/256896-skadis-t-clip-system) on Printables
  by [Line Arc Line (@LineArcLine)](https://www.printables.com/@LineArcLine) and are used unchanged.
  All credit for the clip seat and the T-clip goes to the designer.
  They are licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
  The generated boxes combine the clip seat with new geometry (box, pad, tab).
- OpenCascade via `replicad-opencascadejs` is licensed under LGPL-2.1.
- IKEA and SKÅDIS are trademarks of Inter IKEA Systems B.V. This project is not affiliated with IKEA.

## License

The code is licensed under the [MIT License](LICENSE). The clip seat and T-clip in `parts/`
are not covered by it: they are CC BY 4.0 (see above).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
