// Everything about the sound of the fight that is a matter of taste, in one place. 1 is as it was measured in. 1.5 is clearly more, 0.7 clearly
// less, 0 is off. Change a number, build, listen. test/sound/moments.py makes sound files to compare.
export const TASTE = {
  walls: 1, // what the walls throw back of his own motors when they are near
  wallsReach: 4.5, // m, how far off a wall is heard at all
  indoors: 1, // how much his own motors fill a room, a stairwell or a street
  echo: 1, // the echo of shots and blasts, everywhere
  cracks: 1, // rounds that pass
  guns: 1, // the guns that fire
  hit: 1, // a round in his own frame
  blasts: 1, // explosions near by
  rumble: 1, // the long roll of an explosion, most of what is left of it far away
  debris: 1, // what comes down afterwards
  ears: 1, // how much the ears close at a blast very near
  earsTime: 1, // how long they stay closed
  ring: 1, // the faint tone in the ears afterwards
  front: 1, // the war behind the horizon, and the thunder
  frontOften: 1, // how often it is heard
  shouts: 1, // the enemy's voices, when they are recorded
  radio: 0.6, // how loud the radio is, set after everything that gives it its character. At 1 its peaks went half over full at normal volume
  radioDuck: 0.42, // what is left of everything else while the radio talks. 1 is all of it
};
