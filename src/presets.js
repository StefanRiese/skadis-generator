// Ready-made starting points. Each preset only lists the values that differ
// from the defaults of its kind; choosing one resets everything else.

export const PRESETS = {
  box: [
    { name: "Small box", values: {} },
    { name: "Pen cup", values: { shape: 1, diameter: 70, height: 90, slot: 0 } },
    { name: "Row of bit boxes", values: { box_count: 4, width: 30, depth: 40, height: 25, slot: 0 } },
    { name: "Glue sticks and markers", values: { shape: 1, box_same: 0, boxes: "30:30:70;30:30:70;45:45:60", slot: 0 } },
    { name: "Wide tray", values: { width: 160, depth: 60, height: 25, slot: 0 } },
    { name: "Brush cup with drain hole", values: { shape: 1, diameter: 55, height: 80, slot: 0, floor_hole: 12 } },
    { name: "Cable sleeve, open bottom", values: { width: 80, depth: 50, height: 60, floor: 0, slot: 0 } },
    { name: "Sorting box, 3 × 2 compartments", values: { width: 90, depth: 60, height: 30, slot: 0, div_x: 3, div_y: 2 } },
    { name: "Small parts tray, 4 compartments", values: { width: 120, depth: 45, height: 20, slot: 0, div_x: 4, div_drop: 5 } },
    { name: "Pen cup, 4 sections", values: { shape: 1, diameter: 80, height: 90, slot: 0, div_x: 2, div_y: 2, div_drop: 20 } },
    { name: "Screw bin, sloped front", values: { width: 80, depth: 60, height: 50, slot: 0, front_drop: 30 } },
    { name: "Sloped sorting box, 3 compartments", values: { width: 120, depth: 60, height: 50, slot: 0, front_drop: 30, slope_start: 30, div_x: 3 } },
  ],
  holder: [
    { name: "Screwdrivers, same size", values: {} },
    { name: "Screwdriver set, mixed", values: { same: 0, layout: 1 } },
    { name: "Precision screwdrivers", values: { cols: 8, rows: 1, shaft: 3, head: 14 } },
    { name: "Large screwdrivers", values: { cols: 5, rows: 1, shaft: 8, head: 38 } },
    { name: "Screwdriver set in rings", values: { same: 0, layout: 1, pod_depth: 12 } },
    { name: "Files and awls", values: { same: 0, layout: 1, objects: "File:8:30:3;Awl:5:30:2;Needle file:4:12:6" } },
  ],
  hooks: [
    { name: "Lanyards and loops", values: {} },
    { name: "Lanyard, tape measure, scissors", values: { same: 0 } },
    { name: "Key hooks", values: { count: 8, length: 25, tip: 8, spacing: 16, hook_width: 6, arm: 5, side_fillet: 3 } },
    { name: "Long hooks for cables", values: { count: 3, length: 70, tip: 15, spacing: 45, hook_width: 10, arm: 9, tip_thickness: 6 } },
  ],
  rack: [
    { name: "Pliers, same size", values: {} },
    { name: "Pliers and scissors, mixed", values: { same: 0 } },
    { name: "Wrenches", values: { count: 8, slot: 9, head: 24, slot_length: 25 } },
    { name: "Hammer", values: { count: 1, slot: 36, head: 100, slot_length: 45, thickness: 7 } },
  ],
};
