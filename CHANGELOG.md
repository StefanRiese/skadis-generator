# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.13.0] - 2026-12-23

### Added

- Board designer (`board.html`): place parts on a virtual SKÅDIS board and drag them along the hole
  grid. It warns when parts overlap, when a T-clip does not meet a hole and when a part reaches past the edge.
  - Several boards joined into one: up to six side by side, each 36, 56 or 76 cm wide, and up to three
    rows. There are no holes on the joints; a part may hang across them.
  - Parts come from the presets or from the generator ("Add to board"); "Edit" opens a part in the
    generator and "Update on the board" brings it back.
  - All parts as one zip: a 3MF print plate for each different part and a list of quantities and positions.
  - The layout is kept in the browser and in the link; a shared link sets the own board aside. Undo.

### Changed

- Generator and board designer are two tabs of the same page layout: *Single part* and *Board designer*.
- Simpler settings: only the settings nearly every part needs are always visible. The others are folded into a line per group, which says “changed” while one of its settings differs from the default.
- The front slot and the lower front are one group, and so are walls, floor and dividers. The settings of the slot only show
  while there is one.

## [0.12.0] - 2026-12-22

### Changed

- Links and credits sit in the lower right corner of the 3D view: source on GitHub, changelog
  with the version, the author's GitHub profile and the T-clip credit. On narrow
  screens they are the footer of the page.
- The page, settings form, 3D view and downloads moved to the shared package
  [3d-generator](https://github.com/StefanRiese/3d-generator); nothing changes in use.
- The tests split their cases over all CPU cores.

### Added

- Box: the front can be lower than the back ("Front lower by"), with the rim sloping down to it;
  "Slope starts at" keeps the rim level at the back. Works with the front slot, round boxes,
  rows of different boxes and compartments (the dividers follow the slope).
- Plier rack, a fourth object type: a plate with slots open at the front for pliers, wrenches and
  scissors, with a raised front lip and the ribs, back wall and clip seats of the tool holder.
- Presets: screw bin and sorting box with a sloped front, four plier racks.
- PayPal link ("Buy me a coffee") in the links box, the README and the repository's Sponsor button.
- Releases have the built site as a zip, ready to upload to a web server.

## [0.11.0] - 2026-12-18

### Added

- Box: dividers split each box into compartments, across and front to back (evenly spaced),
  with their own thickness and an optional height below the rim. They reach down through a
  floor hole and run up to the front wall, also inside the slot opening.
- Presets: sorting box 3 × 2, small parts tray with 4 compartments, pen cup with 4 sections,
  screwdriver set in rings.
- Tests build every box and tool holder preset.

### Changed

- Renamed to Skadis Generator (repository `skadis-generator`), as it makes more than boxes.
  The page is now at https://stefanriese.github.io/skadis-generator/; the old address forwards
  there, design links included.
- New icon: a pegboard tile with the SKÅDIS slots and a locked T-clip, for all kinds of parts
  rather than the box only.

## [0.10.0] - 2026-12-18

### Added

- Tool holder: pods can be rings built up on top of the plate (new default pod style, with
  a ring wall setting) or pockets cut into the plate as before. The layout keeps the gap
  between the rings.
- Tool holder: the gap between heads can be negative, so heads (pods, rings) overlap and
  merge. It is limited so at least 1.2 mm stays between the shaft holes.
- The page remembers the last design of each kind (box, tool holder, hook rail) and which kind
  was open, in the browser's local storage; opening the page without a link continues there.
  A shared link still wins. "Reset to defaults" resets the open kind.

### Changed

- Tool holder: the ribs end before the front edge, also in front of large rounded front corners.
- Hook rail: the rail is 20 mm tall by default (0 = only as tall as the hooks need), and each clip seat
  sits on a tab with a round top above it, like the box. Tabs close together are joined with a
  flat top; the corners between the tabs and at the rail ends are rounded alike. A rail height
  of seat height or more still gives one plain plate.
- Hook rail defaults: hook length 30 mm; tip height, hook width and arm thickness 5 mm; the
  scissors hook in the individual list is 40 mm long (no warning with the thinner arm).
- Box default: front slot depth from rim 20 mm.
- Faster tests and deploys: the test files run in parallel, and the T-clip clearance is measured
  only near the clip and against all tool heads at once (about 9.5 → 3 minutes locally).
- Tool holder and hook rail tests: the T-clip may pass the back wall / rail with the play it has
  to the front of its own seat (0.35 mm). The previous check compared with the distance to the
  seat itself, which is 0 (the clip locks into it), and so checked nothing.

## [0.9.0] - 2026-12-17

### Added

- Hook rail, a third object type next to Box and Tool holder: a rail with a row of hooks for
  tools with a string or a loop. Each hook is an arm straight out with a raised tip, joined to
  the rail by a top fillet and side fillets, with rounded vertical edges at the arm end and tip
  (`edge_fillet`, default 1 mm). All hooks the same (number, length, tip height) or a
  hook list with its own length and tip height per hook; spacing, hook width, arm and tip
  thickness, rail height, corner radius, edge margin (outer hooks to the rail ends) and width
  can be set. The rail is as thick as the clip seats (5.4 mm), flush with their front. The arms
  sit flush with the bottom of the rail, so it prints as it hangs. Same clip seats and T-clips
  as the others, four presets, shared links use `kind=hooks`.
- Round boxes (Shape: Rectangular / Round): a round front with a flat back half that sits
  against the board, set by the inside diameter. Works for one box, several boxes and the box
  list (diameter and height per box). The front slot follows the curved wall; its top rounding
  is cut with the slot. Shared links use `shape=1` and `diameter`.
- Box floor can be set to 0: no floor, the box is open at the bottom. A front slot that
  reaches the bottom then cuts straight through it.
- Box floor hole: a round hole in the center of each floor (`floor_hole`, 0 = none), kept at
  least 2 mm inside the walls.
- Presets: "Start from a preset…" below the object types sets up a ready-made design
  (for example a pen cup, a row of bit boxes, a mixed screwdriver set or key hooks) to adjust
  from there.
- "Show board" in the preview: a SKÅDIS board section behind the part, with the holes lined
  up with the T-clips (board dimensions approximate).

### Changed

- Tool holder: the back is always closed and its wall is as thick as the clip seats (5.4 mm),
  flush with their front; the back wall setting (and the open back) is gone.
- Faster rebuilds: parts that are added or cut out together (holes, interiors, slots, hooks,
  clip seats) go into one boolean operation instead of one after another, and identical hooks
  and box interiors are built once and copied. Rebuild after a change in the browser: hook rail
  about 9.5 → 2.7 s, three boxes 6.7 → 4.2 s, tool holder 2.5 → 1.9 s.
- The preview draws the clip seats as separate pieces; they are joined to the part only for the
  downloads (once, on the first download). Rebuilds get faster again: hook rail about 1.9 s,
  three boxes 2.7 s, tool holder 1.3 s, one box 1.2–1.5 s. The downloaded files are unchanged.
- Boxes can be as small as 10 mm wide and 10 mm deep (round: 10 mm diameter); before, the
  minimum was 30 × 15 mm.
- A clip pad that would end inside a rounded back corner now runs out to the side of the box,
  and that corner stays square. This avoids slivers that made the bottom rounding fail.
- Thin lines between the setting groups, above each heading, instead of between every setting.

## [0.8.0] - 2026-12-17

### Added

- Several boxes side by side, joined into one part: all the same size (number of boxes) or
  individual (a list of width, depth and height per box, from left to right). Neighbouring
  boxes share a wall; every box gets the front slot; each clip seat sits above the tallest
  box under it. Shared links use `box_count`, or `box_same=0` with `boxes`.
- Box: choose which clip seat positions get printed, as for the tool holder (`clip_skip`).
  The clip setting is now called "Seat positions" and goes up to 12; 0 (the new default) means
  as many as fit on the spacing, as for the tool holder. Shared links without a seat count
  now get the automatic number, which is more than one for wider boxes.
- The download section is fixed at the bottom of the settings panel; only the settings above it scroll.

### Changed

- Box and tool holder settings use the same structure: what is held (sizes: same or
  individual, then number and sizes or the list), how it is laid out, and under More settings
  the body (walls or plate) and an identical "Clip seats" group (seat positions with 0 = as
  many as fit, spacing, sideways shift, printed seats, seat height, clearance). The holder
  gains the seat spacing, the box gains the sideways seat shift. "Sizes" is always shown.
- Box front slot "Offset X" is now "Shift sideways", positive = to the right seen from the
  front. Shared links with `slot_offset_x` now shift the slot to the other side.
- Box clip seats are numbered from left to right seen from the front.
- Thin lines between the settings of a group.
- Box front slot: kept within the flat part of the front wall, so it no longer cuts into the
  corners when it is wider than the box.
- README: screenshots of the tool holder, updated box screenshots, no development section.

## [0.7.1] - 2026-12-16

### Fixed

- 3MF print plate: the mesh was open along every face border, because each face had its own
  copy of the shared vertices. Slicers then "repaired" it and could close holes completely
  (tool holder) or fill other openings. Vertices at the same position are now merged, so the
  mesh is closed. STEP and STL downloads were not affected.

## [0.7.0] - 2026-12-16

### Added

- A small reset arrow (↺) behind each setting that differs from its default; it resets just
  that setting.

### Changed

- Box default size is now 60 × 40 × 30 mm (inside). Shared links that kept the old default
  size (66 × 66 × 53) now open the new default size.
- Tool holder: the ribs keep their full height up to the front face of the back wall and
  slope down to the front from there (before, they started sloping at the back of the wall).
- Shorter README: an overview of the box and the tool holder instead of a table of every parameter.

## [0.6.0] - 2026-12-16

### Added

- Tool holder: closed back wall across the full width, as high as the ribs, with the ribs
  joined to it (`back_wall`, 0 = open back as before). The clip seats sit in the back wall.

### Changed

- Tool holder: compact layout is narrower. It tries many orders of the objects, places each
  where it widens the layout least, and squeezes the result further.
- Tool holder: objects and clip seats are numbered from left to right as seen from the front.
  A positive sideways shift now moves the seats to the right. Links from 0.5.0 that use
  `clip_skip` or `clip_shift` now pick the mirrored seats.

## [0.5.0] - 2026-12-16

### Added

- Tool holder: a plate with holes for screwdrivers and similar objects, chosen with the new
  **Make** switch. Objects are defined by shaft Ø and head Ø, all the same or as a list with
  quantities. Grid layout (columns × rows) or compact layout (narrowest on the wall within a
  maximum depth). Adjustable plate thickness with optional pods for the thick end, ribs on top
  at both ends, and clip seats with adjustable count, sideways shift and a choice of which
  positions get printed. Shared links use `kind=holder`.
- `test/holder.test.mjs`, run by `npm test`: checks the holder layout and the gaps to the T-clips.

### Changed

- The "Copy link to this box" button is now "Copy link".

## [0.4.0] - 2026-12-16

### Changed

- Width, depth and height now set the inside (open) size of the box instead of the outer
  size. Walls, floor and the pad behind the box are added on top. The new defaults
  (66 × 66 × 53 mm) give the same box as before. Shared links from earlier versions with
  a custom size now make a box that is larger by the wall and floor thicknesses.

## [0.3.0] - 2026-12-15

### Added

- Dark mode screenshot in the README, next to the light one.

### Changed

- The 3D floor grid uses darker lines in dark mode.

### Removed

- The clearance check table on the web page. Builds are faster without it; the check still
  runs in `npm test` on every deploy.

## [0.2.0] - 2026-12-15

### Added

- "Front slot" switch: the front U-slot is optional (off = closed box). Shared links use `slot=0`.
- Screenshot of the generator in the README.
- Logo (`public/logo.svg`), used as the favicon, in the page header and at the top of the README.

### Changed

- The 3D preview and the assembly STEP show the T-clip turned into its locked (horizontal) position.
- The logo shows the T-clip horizontal.
- Only width, depth and height are shown at first. All other parameters are in a folded
  "More settings" section, which opens when a shared link changes one of them.
- The slot width starts at 1 mm; use the "Front slot" switch for a box without a slot
  (a width of 0 no longer means "no slot").

## [0.1.0] - 2026-12-15

### Added

- Browser-based generator (replicad / OpenCascade WASM) with a three.js 3D preview.
- Parameters for box size, walls, floor, corner radius, bottom rounding, the front U-slot
  (width, depth, offset, rounding), number of clip seats and their spacing, clip height,
  pad corner rounding and clearance.
- Clip seat and twist T-clip from the [Skadis T-Clip System](https://www.printables.com/model/256896-skadis-t-clip-system) on Printables by Line Arc Line (@LineArcLine), CC BY 4.0, used unchanged.
- The box sits in front of the board on a pad that is as wide as the clip seat, so the
  interior and the space above it stay clear of the seat and the T-clip (inserted and locked).
- Rounded inner corners between the pad and the box. The bottom edge is rounded in one
  continuous pass around the box and the pad, so the first layers print cleanly.
- Clearance report shown on the page and checked by `npm test`.
- Downloads: 3MF print plate (box and T-clips as separate objects), box STEP/STL,
  T-clip STL lying flat, assembly STEP.
- The page URL holds the changed parameters, so a box can be shared as a link.
- GitHub Actions workflow that tests, builds and deploys to GitHub Pages.
- Python/CadQuery reference implementation in `python/`.
- MIT license for the code (the clip parts in `parts/` stay CC BY 4.0).

[Unreleased]: https://github.com/StefanRiese/skadis-generator/compare/v0.12.0...HEAD
[0.12.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/StefanRiese/skadis-generator/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/StefanRiese/skadis-generator/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/StefanRiese/skadis-generator/releases/tag/v0.1.0
