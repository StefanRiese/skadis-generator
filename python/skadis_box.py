"""Python/CadQuery reference implementation of the Skadis box (the web app in
../src/model.js is the main version). Uses ../parts/clip-seat.step and ../parts/t-clip.step.

Edit the parameters below (or pass overrides on the command line, e.g.
    .venv/bin/python skadis_box.py width=80 slot_width=40
) and run the script. It writes next to this file:
    skadis_box.step / .stl   the box alone
    skadis_tclip.stl         one T-clip, lying flat for printing
    skadis_box.3mf           print plate: box + T-clip(s) as separate objects
    skadis_assembly.step     box with the T-clip(s) inserted (for checking fit)

Coordinate system: X = width (left/right), Y = depth (0 = back face that lies
against the Skadis board, +Y towards the front), Z = up. Units: mm.
"""
import sys
import zipfile
from pathlib import Path

import cadquery as cq

# ---------------------------------------------------------------- parameters
P = dict(
    # inside (open) size of the box; walls, floor and the pad behind it come on top
    width=66.0,
    depth=66.0,
    height=53.0,
    wall=2.0,              # side/front wall thickness
    back_wall=2.0,         # back wall thickness
    pad_fillet=3.0,        # rounding of the vertical inner corner between box back and pad (0 = off)
    floor=2.0,             # bottom thickness
    corner_radius=6.0,     # outer radius of the vertical corners
    bottom_fillet=1.0,     # rounding of the bottom outer edge (0 = off)
    # front slot (open at the top)
    slot=True,             # False = closed box without front slot
    slot_width=30.0,
    slot_depth=30.0,       # measured down from the top rim
    slot_offset_x=0.0,     # shift of the slot from the center
    slot_radius=5.0,       # radius of the two bottom corners of the slot
    slot_top_radius=3.0,   # rounding where the slot meets the rim (0 = off)
    # clip seat / back tab
    clip_count=1,          # number of clip seats
    clip_spacing=40.0,     # horizontal spacing between seats (Skadis pitch = 40)
    clip_height=15.0,      # clip seat center above the top rim (min = seat radius 14.14 + clearance)
    clearance=0.5,         # free gap between box/interior and the clip seat + T-clip
)

PARTS = Path(__file__).resolve().parent.parent / "parts"
CLIP_STEP = PARTS / "clip-seat.step"
TCLIP_STEP = PARTS / "t-clip.step"
CLIP_R = 14.142135623731   # outer radius of the clip seat
CLIP_T = 5.4               # thickness of the clip seat
TCLIP_FRONT = 8.9          # how far the inserted T-clip handle reaches to the front (from y=0)


def parse_overrides(argv):
    for arg in argv:
        key, val = arg.split("=", 1)
        if key not in P:
            sys.exit(f"unknown parameter: {key}")
        cur = P[key]
        P[key] = (val.lower() in ("1", "true", "yes")) if isinstance(cur, bool) else type(cur)(val)


def load_clip():
    """Clip seat as delivered: disc in XZ, flat face at y=0, body at y=-5.4..0.
    Rotate 180° about Z so the flat face stays at y=0 (board side) and the
    body/recess points to +Y (front)."""
    clip = cq.importers.importStep(str(CLIP_STEP)).val()
    return clip.rotate((0, 0, 0), (0, 0, 1), 180)


def load_tclip():
    """T-clip, in the same frame as the clip seat (fits as delivered, in the
    vertical insert position), with the same 180° turn applied."""
    tclip = cq.importers.importStep(str(TCLIP_STEP)).val()
    return tclip.rotate((0, 0, 0), (0, 0, 1), 180)


def clip_positions():
    n = max(int(P["clip_count"]), 0)
    zc = P["height"] + max(P["clip_height"], CLIP_R + P["clearance"])
    return [((i - (n - 1) / 2) * P["clip_spacing"], 0, zc) for i in range(n)]


def tclip_print_pose(tclip, x0, y0=0.0):
    """Lay the T-clip on its large flat side (4.8 mm high) at x >= x0."""
    c = tclip.rotate((0, 0, 0), (0, 1, 0), 90)
    bb = c.BoundingBox()
    return c.translate((x0 - bb.xmin, y0 - bb.ymin, -bb.zmin))


def write_3mf(path, parts, tol=0.01, ang=0.1):
    """3MF with every (name, shape) as its own object, so PrusaSlicer can
    move/scale each part separately."""
    objs, items = [], []
    for i, (name, shape) in enumerate(parts, 1):
        verts, tris = shape.tessellate(tol, ang)
        v = "".join(f'<vertex x="{p.x:.5f}" y="{p.y:.5f}" z="{p.z:.5f}"/>' for p in verts)
        t = "".join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in tris)
        objs.append(f'<object id="{i}" name="{name}" type="model"><mesh>'
                    f'<vertices>{v}</vertices><triangles>{t}</triangles></mesh></object>')
        items.append(f'<item objectid="{i}"/>')
    model = ('<?xml version="1.0" encoding="UTF-8"?>'
             '<model unit="millimeter" xml:lang="en-US" '
             'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
             f'<resources>{"".join(objs)}</resources><build>{"".join(items)}</build></model>')
    types = ('<?xml version="1.0" encoding="UTF-8"?>'
             '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
             '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
             '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'
             '</Types>')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Target="/3D/3dmodel.model" Id="rel0" '
            'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", types)
        z.writestr("_rels/.rels", rels)
        z.writestr("3D/3dmodel.model", model)


def box_offset():
    """Distance from the board (y=0) to the outer back face of the box. The
    inner back face sits in front of the T-clip handle + clearance, so the
    seat and the T-clip are completely outside the box and the space above it."""
    return max(TCLIP_FRONT + P["clearance"] - P["back_wall"], 0.0)


def cavity(top):
    """Inner space of the box from the floor up to z=top."""
    w, d, t, fl, r = P["width"], P["depth"], P["wall"], P["floor"], P["corner_radius"]
    bw, y0 = P["back_wall"], box_offset()
    return (cq.Workplane("XY").workplane(offset=fl).center(0, y0 + (bw + d - t) / 2)
            .rect(w - 2 * t, d - bw - t).extrude(top - fl)
            .edges("|Z").fillet(max(r - t, 0.5)))


def build():
    w, d, h = P["width"], P["depth"], P["height"]
    t, fl, r = P["wall"], P["floor"], P["corner_radius"]
    y0 = box_offset()

    # --- outer solid: box (starts y0 in front of the board) + pad behind it
    # around each clip seat + rounded corners between box and pad. All are
    # joined first, so the bottom edge gets one continuous fillet.
    body = (cq.Workplane("XY").center(0, y0 + d / 2)
            .rect(w, d).extrude(h).edges("|Z").fillet(r))
    if y0 > 0:
        for x, _, _ in clip_positions():
            # same width as the clip seat/tab above -> flush sides
            pad = (cq.Workplane("XY").center(x, (y0 + 1) / 2)
                   .rect(2 * CLIP_R, y0 + 1).extrude(h))
            body = body.union(pad)
            # concave rounding between box back and pad: square minus cylinder,
            # tangent to both faces
            rf = min(P["pad_fillet"], y0 - 0.01)
            if rf > 0:
                for sgn in (-1, 1):
                    strip = (cq.Workplane("XY").center(x + sgn * (CLIP_R + rf / 2), y0 - rf / 2 + 0.5)
                             .rect(rf, rf + 1).extrude(h)
                             .cut(cq.Workplane("XY").workplane(offset=-1)
                                  .center(x + sgn * (CLIP_R + rf), y0 - rf)
                                  .circle(rf).extrude(h + 2)))
                    body = body.union(strip)
        body = body.clean()
    if P["bottom_fillet"] > 0:
        try:
            body = body.faces("<Z").edges().fillet(P["bottom_fillet"])
        except Exception as e:
            print("bottom fillet skipped:", e)
    cav = cavity(h + 1)
    try:
        cav = cav.faces("<Z").edges().fillet(min(1.0, max(r - t, 0.5)))
    except Exception as e:
        print("floor fillet skipped:", e)
    body = body.cut(cav)

    # --- front slot (U shape, open at top)
    sw, sd, sr = P["slot_width"], P["slot_depth"], P["slot_radius"]
    yf = y0 + d
    if P["slot"] and sw > 0 and sd > 0:
        slot = (cq.Workplane("XZ", origin=(P["slot_offset_x"], yf + 1, h - sd))
                .center(0, (sd + 5) / 2).rect(sw, sd + 5).extrude(t + 2)
                .edges("|Y and <Z").fillet(min(sr, sw / 2 - 0.01, sd - 0.01)))
        body = body.cut(slot)
        if P["slot_top_radius"] > 0:
            try:
                sx = P["slot_offset_x"]
                body = body.edges(cq.selectors.BoxSelector(
                    (sx - sw / 2 - 0.1, yf - t - 0.1, h - 0.1),
                    (sx + sw / 2 + 0.1, yf + 0.1, h + 0.1))).edges("|Y").fillet(P["slot_top_radius"])
            except Exception as e:  # fillet is cosmetic, keep going
                print("slot top fillet skipped:", e)

    shell = body.val()

    # --- clip seats on a tab above the pad
    clip = load_clip()
    for x, _, zc in clip_positions():
        # tab: rectangle from just below the rim up to the clip center,
        # minus the clip disc area, plus the clip seat itself
        tab = (cq.Workplane("XZ", origin=(x, CLIP_T, h - 1))
               .center(0, (zc - h + 1) / 2).rect(2 * CLIP_R, zc - h + 1).extrude(CLIP_T))
        disc = cq.Workplane("XZ", origin=(x, CLIP_T + 1, zc)).circle(CLIP_R).extrude(CLIP_T + 2)
        tab = tab.cut(disc)
        body = body.union(tab).union(cq.Workplane().add(clip.translate((x, 0, zc))))

    return body, shell


def check_clearance(shell, seat, tclip):
    """Min distance of seat + T-clip (inserted and turned 90° to lock) to the
    box shell and to the interior extended upwards. Returns list of messages."""
    up = cavity(P["height"] + 100).val()
    out = []
    for i, (x, y, z) in enumerate(clip_positions(), 1):
        s = seat.translate((x, y, z))
        for pose, ang in (("inserted", 0), ("locked", 90)):
            c = tclip.rotate((0, 0, 0), (0, 1, 0), ang).translate((x, y, z))
            out.append(f"clip {i} T-clip {pose:8}: gap to box {shell.distance(c):.2f} mm, "
                       f"to interior/space above {up.distance(c):.2f} mm")
        out.append(f"clip {i} seat             : gap to box {shell.distance(s):.2f} mm, "
                   f"to interior/space above {up.distance(s):.2f} mm")
    return out


if __name__ == "__main__":
    parse_overrides(sys.argv[1:])
    # the geometry works with the outer box size
    P["width"] += 2 * P["wall"]
    P["depth"] += P["back_wall"] + P["wall"]
    P["height"] += P["floor"]
    model, shell = build()
    box = model.val()
    tclip = load_tclip()
    for line in check_clearance(shell, load_clip(), tclip):
        print(line)
    here = Path(__file__).parent

    # box alone
    cq.exporters.export(model, str(here / "skadis_box.step"))
    cq.exporters.export(model, str(here / "skadis_box.stl"), tolerance=0.01, angularTolerance=0.1)

    # T-clip lying flat
    flat = tclip_print_pose(tclip, 0)
    cq.exporters.export(flat, str(here / "skadis_tclip.stl"), tolerance=0.01, angularTolerance=0.1)

    # print plate: box + one T-clip per seat next to it
    bb = box.BoundingBox()
    parts = [("Skadis box", box)]
    for i, _ in enumerate(clip_positions()):
        parts.append((f"T-clip {i + 1}", tclip_print_pose(tclip, bb.xmax + 8, bb.ymin + i * 12)))
    write_3mf(here / "skadis_box.3mf", parts)

    # assembly with the clips inserted
    asm = cq.Assembly(name="skadis_assembly")
    asm.add(box, name="box", color=cq.Color(0.85, 0.4, 0.15))
    for i, (x, y, z) in enumerate(clip_positions()):
        placed = tclip.translate((x, y, z))
        asm.add(placed, name=f"tclip_{i + 1}", color=cq.Color(0.8, 0.8, 0.8))
        clash = box.intersect(placed).Volume()
        print(f"T-clip {i + 1}: overlap with box = {clash:.3f} mm³")
    asm.save(str(here / "skadis_assembly.step"))

    print(f"valid={box.isValid()} solids={len(model.solids().vals())} volume={box.Volume():.0f} mm³")
    print(f"box size {bb.xlen:.1f} x {bb.ylen:.1f} x {bb.zlen:.1f} mm")
    print("wrote skadis_box.step/.stl, skadis_tclip.stl, skadis_box.3mf, skadis_assembly.step")
