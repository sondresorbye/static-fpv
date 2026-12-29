// Blood Run: the line through the hospital, in the frame of the house (x along both wings, z across, y from the cellar floor).
// GATES are the openings in the order they come, and the house is built round them (bloodhouse.js). They are not drawn and they count for
// nothing: only a delivery does. The scripted pilots fly them, and the test checks that they are open.
//   at: the middle. w, h: free width and height in metres. dir: 1 towards +x, -1 back again. v: metres a second a good pilot has there
export const F2 = 7.2, // the floors: the wards, the one under them, and the cellar, which stands half over the ground
  F1 = 3.4,
  B = 26; // the middle of the long wing. The ward wing is at z = 0
const g = (id, x, y, z, w, h, dir, v) => ({ id, at: [x, y, z], w, h, dir, v });
export const GATES = {
  in: [
    g('window', 0, 9.2, 0, 2.5, 2.3, 1, 12),
    g('beds', 10.5, 8.8, 1.3, 2.1, 2.6, 1, 12),
    g('swing door', 20, 8.5, -0.6, 1.9, 2.5, 1, 12),
    g('cabinet', 27.5, 8.7, 1.1, 2.2, 3, 1, 12),
    g('duct', 35, 8.03, 0.1, 4.2, 1.65, 1, 12),
    g('broken wall', 42, 9.1, -0.9, 2.4, 2.4, 1, 12),
    g('lamp', 51.5, 9, -1.6, 2.5, 3, 1, 12),
    g('glass', 62, 9.3, 0.9, 2.2, 1.8, 1, 12.5),
    g('gable', 78, 9.2, 0.2, 4.2, 3, 1, 12.5),
    g('round', 90.6, 9.6, 13, 6, 5, 0, 12),
    g('arch', 78, 9.05, B - 0.4, 2.4, 2.3, -1, 11.5),
    g('screens', 67, 8.8, B + 1.4, 2.2, 2.7, -1, 11.5),
    g('ward door', 57, 8.5, B - 0.6, 2.2, 2.5, -1, 11),
    g('line one', 46, 9.35, B + 0.3, 2.6, 1.3, -1, 10.5),
  ],
  down: [
    g('edge', 38, 8.9, B - 0.4, 2.6, 2.6, -1, 11),
    g('slabs', 32, 7.35, B - 1, 2.5, 2.4, -1, 11),
    g('burst wall', 25, 5.4, B + 0.7, 2.4, 2.3, -1, 11),
    g('lift', 16, 4.75, B - 0.6, 1.9, 2.4, -1, 11),
    g('beam', 7, 2.4, B + 0.2, 2.7, 1.8, -1, 11),
    g('cellar wall', -2, 1.65, B + 1.2, 2.3, 2.2, -1, 11),
    g('pipes', -12, 1.68, B - 0.3, 4, 1.6, -1, 11),
    g('iron door', -22, 1.55, B - 1.2, 1.9, 2.3, -1, 10.5),
    g('line two', -32, 1.85, B, 2.4, 1.2, -1, 9.5),
  ],
};
// The two lines the box is hung on: a wire between two drip stands, with rags on it and a lamp over it. y: the wire
export const HOOK = {
  in: { x: 46, z: B + 0.3, y: F2 + 1.5, w: 2.6, top: F2 + 2.9 },
  down: { x: -32, z: B, y: 1.25, w: 2.4, top: 2.55 },
};
// where a drone starts
export const START = { in: [-34, 10.6, -2.5, 11], down: [55, 8.9, B - 0.2, 10] };
