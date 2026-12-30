// Blood Run: the line through the hospital, in the frame of the house (x along both wings, z across, y from the cellar floor).
// GATES are the openings in the order they come, and the house is built round them (bloodhouse.js). They are not drawn and they count for
// nothing: only a delivery does. The scripted pilots fly them, and the test checks that they are open.
//   at: the middle. w, h: free width and height in metres. dir: 1 towards +x, -1 back again. v: metres a second a good pilot has there
export const F2 = 7.2, // the floors: the wards, the one under them, and the cellar, which stands half over the ground
  F1 = 3.4,
  B = 26; // the middle of the long wing. The ward wing is at z = 0
const g = (id, x, y, z, w, h, dir, v) => ({ id, at: [x, y, z], w, h, dir, v });
// The rhythm: tight as far as the theatre, then open from the lamp round the chimney and into the long wing, where seconds can be won,
// and tight again to the wire
export const GATES = {
  in: [
    g('window', 0, 9.2, 0, 2.5, 2.3, 1, 12),
    g('beds', 10.5, 8.8, 1.3, 2.1, 2.6, 1, 12),
    g('swing door', 20, 8.5, -0.6, 1.9, 2.5, 1, 12),
    g('cabinet', 27.5, 8.7, 1.1, 2.2, 3, 1, 12),
    g('duct', 35, 8.03, 0.1, 4.2, 1.65, 1, 12),
    g('broken wall', 42, 9.1, -0.9, 2.4, 2.4, 1, 12),
    g('lamp', 51.5, 9, -1.4, 2.5, 3, 1, 13.5),
    g('glass', 62, 9.3, -0.6, 2.4, 1.8, 1, 15),
    g('gable', 78, 9.2, 0.2, 4.2, 3, 1, 16),
    g('round', 90.6, 9.6, 13, 6, 5, 0, 14.5),
    g('arch', 78, 9.05, B - 0.4, 2.4, 2.3, -1, 14),
    g('screens', 67, 8.8, B + 0.6, 2.2, 2.7, -1, 14.5),
    g('ward door', 57, 8.5, B - 0.6, 2.2, 2.5, -1, 12.5),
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
  // outside, along the covered way north of the wards and into the porter's lodge. up: at[1] is over the ground here
  slit: [
    { ...g('ambulances', 38, 1.6, -14.8, 2, 2.4, -1, 12), up: 1 },
    { ...g('minibus', 25, 1.45, -13.3, 1.9, 1.5, -1, 12), up: 1 },
    { ...g('planks', 11, 1.6, -14.7, 1.9, 2.6, -1, 12), up: 1 },
    { ...g('garden gate', -8, 1.5, -13.7, 1.9, 2.2, -1, 12), up: 1 },
    { ...g('slit', -31.8, 1.55, -14, 1.15, 0.64, -1, 11.5), up: 1 },
  ],
  // the way in, the other way: what he has flown through once already, with the sun in his eyes
  back: [
    g('duct', 35, 8.03, 0.2, 4.2, 1.65, -1, 11.5),
    g('cabinet', 27.5, 8.6, 1.1, 2.2, 3, -1, 11.5),
    g('swing door', 20, 8.5, -0.6, 1.9, 2.5, -1, 11.5),
    g('beds', 10.5, 8.7, 1.3, 2.1, 2.6, -1, 11.5),
  ],
  // out of the cellar by the door they carried them through. It goes along z
  door: [{ ...g('cellar door', -43.4, 1.35, 20, 2.4, 2.5, 0, 9), z: 1 }],
};
// The two lines the box is hung on: a wire between two drip stands, with rags on it and a lamp over it. y: the wire
export const HOOK = {
  in: { x: 46, z: B + 0.3, y: F2 + 1.5, w: 2.6, top: F2 + 2.9 },
  down: { x: -32, z: B, y: 1.25, w: 2.4, top: 2.55 },
};
// where a drone starts
export const START = { in: [-34, 10.6, -2.5, 11], down: [55, 8.9, B - 0.2, 10], slit: [52, 1.7, -14, 11], back: [31.5, 8.6, 1, 10.5], door: [-43.4, 1.45, 30.6, 8.5] };
