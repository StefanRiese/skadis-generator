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

A parametric box and tool holder plate for the IKEA SKÅDIS pegboard that runs in your browser.
You set the size, see a 3D preview, and download STEP, STL or a print-ready 3MF. Both hang on
twist T-clips that sit in clip seats at the back.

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

## Tool holder

Switch **Make** to **Tool holder** for a flat plate with holes, for screwdrivers, awls, files and
similar things: the shaft goes through a hole, the thick end rests on top of the plate.

- Each object has two diameters: the **shaft Ø** goes through the plate (hole = shaft Ø + hole
  clearance), the **head Ø** is the space the thick end needs. Neighbours stay head Ø + gap apart.
- **Same size**: every object has the same diameters. **Individual**: a list of objects, each with
  a name, both diameters and a quantity.
- **Grid**: a fixed number of columns and rows. Column and row pitch follow the largest head in each.
- **Compact**: as narrow as possible on the wall, within a maximum depth from the board. It places
  the objects one by one, each where it widens the layout least, for many orders of the objects
  (fixed shuffles, so a link always gives the same layout), also tries straight and staggered rows and
  plain grids, and then squeezes the narrowest result further until it no longer fits.
- Objects and clip seats are numbered from left to right as seen from the front: the first objects in
  the list go into the left column.
- **Pod depth** sinks a pocket of head Ø into the plate so the thick end sits in a cup. Make the
  plate thicker for deep pods (pod depth is at most thickness − 1.2 mm).
- The back is closed: a back wall across the full width, as high as the ribs. The ribs stand on top
  of the plate at the left and right end, joined to the back wall and highest there.
- Clip seats sit in the back wall on the 40 mm pitch. You set how many positions there are, shift them
  sideways in 20 mm steps, and pick which ones get printed, for example 3 positions with only the outer
  two printed. The back wall stays closed where a seat is left out.
  Where a seat overlaps a rib, the rib is cut back so the T-clip still fits.
- The thick ends and the ribs stay clear of the T-clips; `npm test` checks this for several holders.

| Group | Parameter | Default | Description |
|---|---|---|---|
| Layout | Arrangement / Objects | Grid / Same size | Layout mode and how the objects are defined |
| Object | Shaft Ø / Head Ø | 6 / 28 | Diameters when all objects are the same |
| Grid | Columns / Rows | 4 / 2 | Grid size (with individual objects, rows follow from the count) |
| Compact | Number of objects / Max depth | 8 / 75 | How many objects, and how far the plate may stick out |
| Plate | Thickness / Pod depth | 4 / 0 | Plate thickness and depth of the pocket for the thick end |
| Plate | Gap between heads / Hole clearance / Edge margin | 3 / 0.6 / 3 | Spacing and fit |
| Plate | Front corner radius | 3 | Rounding of the two front corners |
| Ribs and back | Height / Rib thickness | 30 / 3 | Back wall and ribs at both ends (height 0 = none) |
| Ribs and back | Back wall | 3 | Thickness of the closed back (0 = open back) |
| Clip | Seat positions / Shift sideways | 0 (auto) / 0 | Number of positions on the 40 mm pitch and their sideways shift (positive = right) |
| Clip | Printed seats | all | Which positions get a clip seat |
| Clip | Height above plate / Clearance | 15 / 0.5 | As for the box |

## Development

Requires Node.js 22+.

```bash
npm install
npm run dev       # local dev server
npm test          # builds test boxes and tool holders in Node and checks the clearances
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
```

### Project layout

| Path | Contents |
|---|---|
| `index.html`, `src/main.js`, `src/style.css` | Page, parameter form, three.js preview, downloads |
| `src/worker.js` | Web worker: loads OpenCascade, builds the model, exports files |
| `src/model.js` | The parametric box and its parameter definitions |
| `src/holder.js` | The tool holder plate: parameters, layout (grid / compact) and model |
| `src/threemf.js` | 3MF writer (separate object per part) |
| `parts/` | Clip seat and T-clip STEP files (used unchanged) |
| `test/model.test.mjs`, `test/holder.test.mjs` | Node checks of the box and the tool holder |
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
  The generated boxes and holders combine the clip seat with new geometry (box, pad, plate, ribs, tab).
- OpenCascade via `replicad-opencascadejs` is licensed under LGPL-2.1.
- IKEA and SKÅDIS are trademarks of Inter IKEA Systems B.V. This project is not affiliated with IKEA.

## License

The code is licensed under the [MIT License](LICENSE). The clip seat and T-clip in `parts/`
are not covered by it: they are CC BY 4.0 (see above).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
