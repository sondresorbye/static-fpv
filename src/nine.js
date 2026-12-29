// The nine: who they are in the photograph, how they stand, and the one line about each of them. No three.js in here.
// The picture itself is made by photo/ (photo/README.md) from the same numbers, and the ending can put the same people in the same places:
// AT gives where, and HOW gives m.A.how for the pose 'stand' in soldier.js.
// x: metres to the right in the picture, z: towards the camera, yaw: degrees, h: size. The ids are those in story/crew.js.
export const AT = {
  ask: { x: -2.42, z: -0.05, yaw: 14, h: 1.045 },
  myr: { x: -1.62, z: 0.95, yaw: 12, h: 1.05 },
  rim: { x: -1.36, z: -0.02, yaw: 6, h: 0.985 },
  tinde: { x: -0.6, z: -0.05, yaw: -4, h: 1.01 },
  lo: { x: -0.22, z: 1.0, yaw: 2, h: 0.955 },
  eik: { x: 0.26, z: 0.05, yaw: -3, h: 1.0 },
  siv: { x: 1.02, z: 0, yaw: -10, h: 0.94 },
  vik: { x: 1.3, z: 1.0, yaw: -14, h: 0.98 },
  berg: { x: 2.0, z: -0.85, yaw: -12, h: 0.995 },
};
const SEAT = { hips: [0, 0.5, -0.12], tilt: [-4, 0, 0], knees: [0.42, 0.42], foot: [0.2, 0, 0.36, 0, 14, 0], foot2: [-0.2, 0, 0.33, 0, -14, 0] };
export const HOW = {
  // tall, straight, one hand on the rifle that stands beside him
  ask: { hips: [0.02, 0.935, 0], spine: [0, 4, 0], head: [1, -8, -2], right: [-0.3, 0.02, 0.2], left: [0.25, -0.29, 0.04], elbows: [0.3, 0.45], foot: [0.14, 0, 0.1, 0, 14, 0], foot2: [-0.12, 0, 0.12, 0, -14, 0] },
  // sits heavily, the machine gun across his knees
  myr: { ...SEAT, spine: [16, 0, 2], head: [3, -8, 0], left: [0.2, -0.27, 0.36], right: [-0.24, -0.27, 0.33], elbows: [0.7, 0.75], knees: [0.7, 0.7], foot: [0.27, 0, 0.36, 0, 22, 0], foot2: [-0.27, 0, 0.34, 0, -22, 0] },
  // leans on Pike
  rim: { hips: [0.05, 0.925, 0], tilt: [0, 0, -3], spine: [0, 8, -6], head: [-3, 6, -9], left: [0.5, 0.2, 0.02], right: [-0.23, -0.21, 0.12], elbows: [0.9, 0.9], foot: [0.13, 0, 0.12, 0, 12, 0], foot2: [-0.2, 0, 0.1, 0, -20, 0] },
  // arms crossed, looks the other way
  tinde: { hips: [0, 0.935, 0], spine: [-3, 2, 0], head: [2, 17, 2], left: [-0.13, 0.0, 0.245], right: [0.12, -0.045, 0.21], elbows: [0.75, 0.75], foot: [0.16, 0, 0.12, 0, 14, 0], foot2: [-0.15, 0, 0.1, 0, -14, 0] },
  // on a box, the food tin in his hands
  lo: { ...SEAT, hips: [0, 0.45, -0.12], spine: [13, 0, 0], head: [-2, 2, 3], left: [0.075, -0.17, 0.36], right: [-0.075, -0.17, 0.36], elbows: [0.3, 0.3], knees: [0.12, 0.12], foot: [0.1, 0, 0.32, 0, 2, 0], foot2: [-0.09, 0, 0.36, 0, -2, 0] },
  // in the middle, the helmet under his arm
  eik: { hips: [-0.02, 0.93, 0], spine: [-2, 0, 0], head: [0, 0, 0], left: [0.25, -0.28, 0.07], right: [-0.31, -0.13, 0.13], elbows: [0.3, 1], foot: [0.15, 0, 0.13, 0, 10, 0], foot2: [-0.12, 0, 0.1, 0, -14, 0] },
  // both hands on the bag
  siv: { hips: [0.03, 0.93, 0], tilt: [0, 0, 2], spine: [0, 6, -2], head: [2, 8, -4], left: [0.2, -0.17, 0.2], right: [0.02, -0.12, 0.24], elbows: [0.55, 0.6], foot: [0.13, 0, 0.12, 0, 12, 0], foot2: [-0.12, 0, 0.07, 0, -8, 0] },
  // on one knee beside the radio, the handset in his hand
  vik: { hips: [0, 0.5, -0.02], tilt: [2, 0, 0], spine: [6, 0, 0], head: [-3, 12, 4], left: [0.17, -0.2, 0.3], right: [-0.14, 0.06, 0.2], elbows: [0.4, 0.9], knees: [0.2, 0.3], foot: [0.16, 0, 0.36, 0, 10, 0], foot2: [-0.15, 0.02, -0.28, 52, -10, 44] },
  // a step behind the others
  berg: { hips: [0.03, 0.92, 0], tilt: [0, 0, 1], spine: [7, 8, 0], head: [0, 10, 3], left: [0.25, -0.27, 0.07], right: [-0.24, -0.27, 0.06], elbows: [0.35, 0.35], foot: [0.12, 0, 0.12, 0, 14, 0], foot2: [-0.13, 0, 0.04, 0, -16, 0] },
};
// Those who are still there, in the same places. (x, z): where the middle of the front of the picture is in the world, yaw: which way they look.
// Nobody has moved closer. Gives [{id, x, z, yaw, h, how}] for soldiers with s and pose 'stand', how and h go into m.A
export function places(mem, x, z, yaw = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return Object.keys(AT)
    .filter((id) => mem.alive(id))
    .map((id) => {
      const a = AT[id];
      return { id, x: x + a.x * c + a.z * s, z: z - a.x * s + a.z * c, yaw: yaw + (a.yaw * Math.PI) / 180, h: a.h, how: HOW[id] };
    });
}

// ---- what is remembered about each of them ----
// has(mission): it is done. up(id): alive. n: how many are left. For somebody who is dead the line stays as it was that day.
const N = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const LINE = {
  eik: ({ has, n }) => (n < 9 ? `Promised to bring home nine. Counts ${N[n]}.` : has('blokk') ? 'Counts under his breath. Gets to nine every time.' : has('daggry') ? 'Counts under his breath.' : 'Has promised to bring home nine.'),
  lo: ({ has }) => (has('lastbus') ? 'Has still not eaten.' : has('blokk') ? "Bram's nephew. Always asked whether he has eaten." : has('daggry') ? 'Whispers, also when there is nobody near.' : 'Nineteen. Whispers.'),
  siv: ({ has }) => (has('lastbus') ? 'Has washed her hands. The times are still there.' : has('blokk') ? 'There is no more room on the back of her hand.' : 'Writes the time on the back of her hand.'),
  myr: ({ has }) => (has('bro') ? 'Still thinks about the cupboard.' : has('blokk') ? 'Used all five words on a cupboard.' : 'Says five words a day.'),
  berg: ({ has }) => (has('blokk') ? 'Last through the door. Held it for the others.' : has('daggry') ? 'Always last through the door. Limps now.' : 'Always last through the door.'),
  rim: ({ has, up }) => (!up('tinde') ? 'Owes Pike twenty. Carries it in his breast pocket.' : has('bro') ? 'Has it ready. Has not said so.' : has('blokk') ? 'Owes Pike twenty. Says it is not forty.' : 'Owes Pike twenty.'),
  tinde: ({ has, up }) => (!up('rim') ? 'Says nobody owes him anything.' : has('blokk') ? 'Says it is forty now.' : 'Is owed twenty.'),
  ask: ({ has }) => (has('bro') ? 'Counts down. Will not say from what.' : 'Counts down, never up.'),
  vik: ({ has }) => (has('tower') ? 'More batteries than food. Not many batteries.' : 'More batteries than food.'),
};
// order: the ids of the missions in the order they come
export function lineOf(id, mem, order) {
  const D = mem.d,
    fell = order.indexOf(D.lost[id]),
    before = (m) => fell < 0 || order.indexOf(m) < fell,
    up = (q) => !D.lost[q] || (fell >= 0 && order.indexOf(D.lost[q]) >= fell);
  return LINE[id]({ has: (m) => !!D.done[m] && before(m), up, n: Object.keys(AT).filter(up).length });
}
