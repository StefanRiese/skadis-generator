<p align="center">
  <a href="https://stefanriese.github.io/skadis-generator/"><img src="public/logo.svg" alt="Skadis Generator logo" width="120" height="120"></a>
</p>

# Skadis Generator

[![Deploy to GitHub Pages](https://github.com/StefanRiese/skadis-generator/actions/workflows/deploy.yml/badge.svg)](https://github.com/StefanRiese/skadis-generator/actions/workflows/deploy.yml)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-d9661a?logo=github)](https://stefanriese.github.io/skadis-generator/)
[![Version](https://img.shields.io/github/package-json/v/StefanRiese/skadis-generator)](CHANGELOG.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Parts: CC BY 4.0](https://img.shields.io/badge/clip%20parts-CC%20BY%204.0-lightgrey)](https://creativecommons.org/licenses/by/4.0/)
[![Donate: PayPal](https://img.shields.io/badge/donate-PayPal-00457C?logo=paypal)](https://www.paypal.com/paypalme/stefanriese)

A parametric box, tool holder plate, hook rail and plier rack for the IKEA SKÅDIS pegboard that runs in your browser.
You set the size, see a 3D preview, and download STEP, STL or a print-ready 3MF. All of them hang on
twist T-clips that sit in clip seats at the back.

**Live:** https://stefanriese.github.io/skadis-generator/

| | Light mode | Dark mode |
|---|---|---|
| **Box** | [![Screenshot in light mode: parameter panel on the left, 3D preview of a sorting box with 3 × 2 compartments and two T-clips on the right](docs/screenshot.png)](https://stefanriese.github.io/skadis-generator/#width=90&depth=60&slot=0&div_x=3&div_y=2) | [![Screenshot of the box in dark mode](docs/screenshot-dark.png)](https://stefanriese.github.io/skadis-generator/#width=90&depth=60&slot=0&div_x=3&div_y=2) |
| **Tool holder** | [![Screenshot in light mode: list of tools on the left, 3D preview of a tool holder plate with ring pods around the holes, ribs, a closed back and three T-clips on the right](docs/screenshot-holder.png)](https://stefanriese.github.io/skadis-generator/#kind=holder&same=0&layout=1&pod_depth=10) | [![Screenshot of the tool holder in dark mode](docs/screenshot-holder-dark.png)](https://stefanriese.github.io/skadis-generator/#kind=holder&same=0&layout=1&pod_depth=10) |
| **Hook rail** | [![Screenshot in light mode: hook list with lanyard, tape measure and scissors on the left, 3D preview of a hook rail with five hooks of different lengths and three T-clips on the right](docs/screenshot-hooks.png)](https://stefanriese.github.io/skadis-generator/#kind=hooks&same=0) | [![Screenshot of the hook rail in dark mode](docs/screenshot-hooks-dark.png)](https://stefanriese.github.io/skadis-generator/#kind=hooks&same=0) |

The page follows your system's light or dark setting.

All geometry is computed in your browser by OpenCascade (WASM, via [replicad](https://replicad.xyz)).
Nothing is uploaded.

## What you can make

**Box** – an open box that hangs in front of the board, rectangular or round. You set the
inside size; an optional U-slot in the front makes it easy to reach in. Several boxes can sit side by side as one part,
all the same size or each with its own width, depth and height. Dividers split each box into
compartments, across and front to back, up to the rim or lower. The front can be lower than
the back, like a storage bin: the rim slopes down to it, and the dividers follow the slope.

**Tool holder** – a plate with holes for screwdrivers, awls, files and similar tools: the shaft
goes through a hole, the thick end rests on top. Define each tool by two diameters (shaft and
thick end), all the same or as a list. Place them in a grid or let the generator pack them as
narrow as possible on the wall. The back is closed and ribs at both ends keep the plate stiff;
pods can hold the thick ends: rings built up on top of the plate, or pockets in a thicker plate.

**Hook rail** – a row of hooks for tools with a string or a loop (lanyards, tape measures,
scissors). Each hook is an arm straight out from the rail with a raised tip that keeps the loop
on, joined to the rail with fillets on top and at both sides. All hooks the same or each with its
own length and tip height. The arms sit at the bottom of the rail, so it prints as it hangs,
without supports. The rail is low (20 mm by default); the clip seats sit on rounded tabs
above it, like the tab of the box.

**Plier rack** – a plate with slots that are open at the front, for pliers, wrenches and scissors:
slide the tool in from the front, the narrow part hangs through and the wide part rests on top.
Set slot and tool width, all the same or as a list. A raised lip at the front keeps the tools
from sliding out; ribs and the closed back are the same as on the tool holder.

All of them hang on one or more T-clips on the 40 mm SKÅDIS pitch and stay clear of the clips.
You choose which seat positions get printed.
Start from a preset or from scratch. The preview can show a section of the SKÅDIS board
behind the part. The most important settings are always visible, the others are folded into groups below them. The page URL
holds what you changed, so you can share a design as a link. Your browser also remembers
the last design of each kind, so reopening the page continues where you left off.

## Board designer

The [board designer](https://stefanriese.github.io/skadis-generator/board.html), the second tab of the page, plans a whole board: add parts from the
presets, or press **Add to board** in the generator, and drag them along the holes. New parts go to the first free place.
Parts that overlap, miss a hole with a T-clip or reach past the edge turn red, and the list says why.

Join several boards side by side, each 36, 56 or 76 cm wide, and hang rows of them on top of each other; parts may
hang across the joints. The link holds the whole layout, and **All parts** downloads a print plate for each
different part with a list of quantities and positions.

The check covers the printed parts and their T-clips, not the tools in them: leave room above holders and boxes yourself.
The hole grid is assumed to start 20 mm from the edges; **Shifted holes** switches to the other pattern.

## Downloads

| Button | File |
|---|---|
| Print plate | `.3mf` with the part and the T-clip(s) as separate objects |
| Box / Holder / Hook rail / Plier rack | `.step` / `.stl` |
| T-clip | `.stl`, lying flat for printing |
| Assembly | `.step` with the part and the inserted T-clip(s), for checking the fit |

## Run it on your own web server

Each [release](https://github.com/StefanRiese/skadis-generator/releases) has the built site as `skadis-generator-<version>.zip`,
with `index.html` at the top. Unpack it into any folder of a web server, or upload it as it is on the
settings page of [lan-overview](https://github.com/StefanRiese/lan-overview). Pushing a tag `vx.y.z` builds
the release (`.github/workflows/release.yml`); `package.json` and `CHANGELOG.md` must have that version.

## Coordinate system

X = width, Y = depth (0 = the board, +Y towards the front), Z = up. Units are mm.

## Third-party parts and licenses

- `parts/clip-seat.step` and `parts/t-clip.step` come from the
  [Skadis T-Clip System](https://www.printables.com/model/256896-skadis-t-clip-system) on Printables
  by [Line Arc Line (@LineArcLine)](https://www.printables.com/@LineArcLine) and are used unchanged.
  All credit for the clip seat and the T-clip goes to the designer.
  They are licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
  The generated boxes, holders, hook rails and plier racks combine the clip seat with new geometry (box, pad, plate, ribs, rail, hooks, tab).
- OpenCascade via `replicad-opencascadejs` is licensed under LGPL-2.1.
- IKEA and SKÅDIS are trademarks of Inter IKEA Systems B.V. This project is not affiliated with IKEA.

## License

The code is licensed under the [MIT License](LICENSE). The clip seat and T-clip in `parts/`
are not covered by it: they are CC BY 4.0 (see above).

## Support

If the generator is useful to you, you can [buy me a coffee via PayPal](https://www.paypal.com/paypalme/stefanriese).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
