// Everything that is said over the radio. The code says lines by id and never puts words together itself, so that every
// line can be recorded once and shipped as a sound file: voice/<id>.mp3 (see voice/README.md).
//   id      stable. A recording belongs to it, so give a rewritten line a new id only if the old recording must not be used
//   by      who says it, a key in SPEAKERS
//   text    the subtitle
//   say     what is spoken, when that is written differently
//   unused  nothing says it now. The line and its recording are kept, but the recording is not put in the page (build.mjs)
//   dir     direction for the actor. tag: audio tag for the voice service. ctx: what is going on
// Lines that differ only in a last number (hit.1, hit.2) are a pool: pool('hit') is the list, and the radio never picks the
// same one twice in a row. Several ids in a row (['hit.1', 'down.3']) are played one after another as one message.
// This file has no imports but the names of the places and of the two countries, so that node can read it (voice/csv.mjs, build.mjs).
import { THEM, US } from './names.js';
import { LANES, place } from './frontpos.js';

// name: what the campaign calls them. role: what the other missions call them, where nobody has been introduced.
export const SPEAKERS = {
  odell: { name: 'Odell', role: 'Observer' },
  tully: { name: 'Tully', role: 'Squad leader' },
  bram: { name: 'Bram', role: 'Workshop' },
  hollis: { name: 'Hollis', role: 'Command' },
  joss: { name: 'Joss', role: 'Listening post' },
  sabine: { name: 'Sabine', role: 'Medic' },
  duggan: { name: 'Duggan', role: 'Machine gun' },
  kemp: { name: 'Kemp', role: 'Rifleman' },
  rafferty: { name: 'Rafferty', role: 'Rifleman' },
  pike: { name: 'Pike', role: 'Rifleman' },
  linden: { name: 'Linden', role: 'Marksman' },
  vance: { name: 'Vance', role: 'Radio operator' },
  // the front: one voice for each part of it. On the screen they are "Squad 3" and so on
  west: { name: 'West', role: 'West' },
  center: { name: 'Center', role: 'Center' },
  east: { name: 'East', role: 'East' },
  driver: { name: 'Carrier', role: 'Carrier' },
  marlow: { name: 'Marlow', role: 'Bus driver' },
  teague: { name: 'Teague', role: 'Pilot' }, // the Magpie before you
};
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'],
  TEN = { 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety' };
export const word = (n) => NUM[n] || (n < 100 ? TEN[n - (n % 10)] + (n % 10 ? '-' + NUM[n % 10] : '') : String(n));
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const Word = (n) => cap(word(n));

export const LINES = {};
const POOL = {};
// rows: [id, text, direction, {say, tag, ctx, by}]
const add = (by, ctx, rows) => {
  for (const [id, text, dir, o] of rows) {
    if (LINES[id]) throw new Error('line twice: ' + id);
    LINES[id] = { id, by, text, dir, ctx, ...o };
    const m = /^(.*)\.\d+$/.exec(id);
    if (m) (POOL[m[1]] ||= []).push(id);
  }
};
// the same sentence many times: the variants of one pool
const many = (by, ctx, key, dir, texts, o) => add(by, ctx, texts.map((t, i) => [`${key}.${i + 1}`, t, dir, o]));
export const pool = (k) => POOL[k] || [];
export const textOf = (ids) => [].concat(ids).map((i) => LINES[i].text).join(' ');

// ==== 0. THE OPENING ====
// story/intro.js. The night the line broke, and the morning after somebody has to take over. New lines, not recorded.
add('odell', 'The opening. A map on a table, a lamp. She tells the new pilot where we are, in as few words as she can.', [
  ['in.river', 'One river. One bridge that will take a tank.', 'low, dry, close. She draws while she talks', { ctx: 'A pencil follows the river on the map and stops at the bridge.' }],
  ['in.wants', `${THEM} wants it. We're ${US}. We're in the way.`, 'the same tone. The last sentence is as near to a joke as she gets', { ctx: 'Their column on the road.' }],
  ['in.ostrey', 'Ten days ago nine thousand people lived here.', 'no weight on it. The number does that', { ctx: 'A street, first with lights in the windows, then empty.' }],
  ['in.nine', 'Nine people, in a trench dug for thirty.', 'slower. She knows all nine', { ctx: 'She counts them on the map.' }],
]);
add('odell', 'The opening. Night, the attack. She sees it from above and talks to Teague, the pilot before you, a friend.', [
  ['in.twenty', 'Magpie. I count twenty.', 'low and even. She has already counted twice', { ctx: 'The attack is on its way to the trench.' }],
  ['in.magpie', 'Magpie.', 'quiet. She knows. It is hardly a question', { ctx: 'The picture is gone, and so is the one who flew it. Nobody answers.' }],
]);
add('teague', 'The opening. She flies her last three drones. Tired, quick, at home in this. Never a hero.', [
  ['in.three', "I've got three.", 'dry, almost a joke. Three drones against twenty vehicles', { ctx: 'She answers Odell, who has counted twenty.' }],
  ['in.behind', "They're through. Coming round behind.", 'short, busy with her hands', { ctx: 'The vehicles have driven over the trench.' }],
  ['in.alone', 'Odell. Are we alone up here?', 'slower. She has heard a motor that is not hers', { ctx: 'Something red shines behind the wreck.' }],
]);
add('bram', 'The opening. In the pickup the evening after. He drives, and talks through the open window behind him.', [
  ['in.hers', 'Those were hers.', 'gruff, eyes on the road. He means the goggles with the crack', { ctx: 'The new pilot turns them round in his hands.' }],
  ['in.left', 'She always went left. So it waited there.', 'has thought about it all day. No drama', { ctx: 'What killed Teague.', unused: true }],
  ['in.now', "You're Magpie now.", 'plain. Not a gift', { ctx: 'The name goes on to the next one.' }],
]);

// ==== 1. LAST LIGHT ====
add('odell', 'Last Light. Evening. The pilot follows a pickup over the fields.', [
  ['ll.gotyou', "Magpie. I've got your picture. Stop that jeep.", 'low and clear, a short stop after the name. Last night nobody answered it', { ctx: 'The first thing Odell says after the film. There she said the name into the static, and it stayed silent.' }],
  ['ll.picture', "Magpie, your picture's in. She's all yours.", 'calm, matter of fact, hands over the controls', { ctx: 'The very first line of the game. Magpie is the pilot.', unused: true }],
  ['ll.around', "He's gone around the north side. Take him in the yard.", 'calm, a little quicker', { ctx: 'The jeep did not follow through the barn.' }],
  ['ll.trucks', "Two trucks coming down off the hill. Men in the back. They're headed for the farm.", 'reads it off like a measurement'],
  ['ll.why', "That's why I'm telling you.", 'dry, no pause to enjoy it', { ctx: 'Answer to Bram: "I\'m at the farm."' }],
  ['ll.turning', "The other one's turning. Don't let it get home.", 'quicker, still level', { ctx: 'One truck is hit, the second one flees.' }],
  ['ll.fewer', 'Yes. Fewer in a minute.', 'dry, busy with something else', { ctx: 'Answer to Tully, who asks if there are people behind him.' }],
  ['ll.lookup', 'Look up now. Top of the hill.', 'quiet, she has just understood it herself'],
  ['ll.station', "The gas station at Colver. They're filling up from our own tanks.", 'flat. This is bad news and she does not decorate it', { ctx: 'Colver is said COL-ver.' }],
  ['ll.sign', "Machine gun by the sign. It sees the road, not the back. Come in from the east if you want some peace.", 'practical, almost friendly'],
  ['ll.engines', "They're starting engines.", 'level, a small warning'],
  ['ll.out', "First one's out, going north.", 'level'],
  ['ll.another', "Another one's leaving.", 'level, slightly tired of it'],
  ['ll.cameback', 'They came back when Magpie died. I counted eighteen.', 'level, a little slower than a report. No tears in it', { ctx: 'Comes right after the number of wrecks: "Seven wrecks. They came back when Magpie died. I counted eighteen." The night before, Magpie had turned the attack.' }],
  ['ll.counted', 'I counted eighteen go in last night.', 'level. She already knows what this means', { ctx: 'Comes right after the number of wrecks: "Seven wrecks. I counted eighteen go in last night."', unused: true }],
  ['ll.yes', 'Yes.', 'short, low', { ctx: 'Hollis has just said how many are missing.' }],
]);
add('odell', 'Last Light. The gas station has burned. Hollis asked for numbers.', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ['ll.wrecks.n' + n, n === 1 ? 'One wreck.' : `${Word(n)} wrecks.`, 'counts, level, end left open: the next line follows at once']));
add('hollis', 'Last Light.', [
  ['ll.looking', 'What am I looking at?', 'low, sharp. She expects an answer, not a guess', { ctx: 'She sees tanks at the gas station.' }],
  ['ll.nothing', "Then let's not leave them any.", 'a decision, made while speaking', { ctx: 'They are filling up from our own fuel tanks.' }],
  ['ll.numbers', 'Odell. Numbers.', 'low, tired, straight to it'],
]);
add('hollis', 'Last Light. The end. What is missing will come back in the next mission.', [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((n) => ['ll.missing.n' + n, `So we're missing ${word(n)}.`, 'does the sum aloud, does not like it']));
add('bram', 'The Night Drive. The night to day eighteen. He drives without lights, with the pilot in the back. It is the last time they hear him.', [
  ['nd.dark', "No lights from here on. You're my eyes.", 'low, close to the microphone, the engine under him'],
  ['nd.two', 'Something landed on us. Two of them. Push them off.', 'not afraid, annoyed. It is his truck'],
  ['nd.moved', 'It jumped. Other side.', 'quick, he hears it on the metal'],
  ['nd.off1', "One's gone.", 'short'],
  ['nd.off2', "That's both. Mind the paint next time.", 'dry, relieved'],
  ['nd.hit1', 'That was the window. Still here.', 'dry'],
  ['nd.hit2', 'It pulls to the left now.', 'he holds the wheel hard'],
  ['nd.hit3', 'One more and we walk, Magpie.', 'short of breath'],
  ['nd.fine', "I'm fine. Keep flying.", 'too quick, one breath too few. He is hurt, and does not say so', { ctx: 'The window beside him has just been broken.' }],
  ['nd.look', 'Look ahead for me. Is the crossroads empty?', 'tired, close'],
  ['nd.clear', "Good. That's the last battery on you, so bring it home. Land it in the back.", 'as if it was an ordinary thing to ask'],
  ['nd.landed', 'Ha. Nobody will believe that.', 'he laughs, and it hurts'],
  ['nd.off', "This is you. Take the box, and walk the rest.", 'low, the engine idles'],
  ['nd.think', "It's you they want. Let them think you're in here. Hit what you see.", 'calm. He has made up his mind, and it is not up for discussion', { ctx: 'You are out of the truck. He turns his lights on and drives the other way, so that they fire at him.' }],
  ['nd.lights', "There's something out there you can't see. I'll show you.", 'calm. He has made up his mind', { unused: true }],
  ['nd.there', 'There. See it?', 'quick, there is shooting round him'],
  ['nd.tully', 'Tully.', 'only the name. He wanted to say more', { ctx: 'The last thing he says, when Joss is dead.' }],
  ['nd.again.land', 'Again. Behind me first, then down.', 'calm'],
  ['nd.again.push', 'Again. Softly.', 'calm'],
]);
add('odell', 'The Night Drive. She follows the truck on the net.', [
  ['nd.leak', "That isn't your picture, Magpie. It's theirs.", 'level, she has just understood it'],
  ['nd.near', 'It gets clearer the closer you are to whoever sends it.', 'thinks while she talks'],
  ['nd.fell', "They're dropping. All of them.", 'quiet surprise'],
  ['nd.three', 'Two behind you. And one more, and that one sits still.', 'listens while she talks'],
  ['nd.left', "It's waiting on the left. You always go left.", 'quick and low'],
  ['nd.right', "It's waiting on the right. You always go right.", 'quick and low'],
  ['nd.wall', 'One hit the wall. Now it knows that way too.', 'quick'],
  ['nd.knew', 'It knew where you would go.', 'level'],
  ['nd.slow', 'The one behind you had time. Go through sooner.', 'level'],
  ['nd.beside', 'Not past the wall. Through it.', 'short'],
  ['nd.both', "Both down. There's still one.", 'does not trust it'],
  ['nd.leaves', "It's leaving. Why is it leaving?", 'to herself'],
  ['nd.raise', "It's raising its rockets, Magpie.", 'held back'],
  ['nd.again.way', 'Again. Not the way you went last time.', 'level'],
  ['nd.again.rack', 'Again. Follow his lights.', 'level'],
  ['nd.again.eyes', 'Again. Follow the picture.', 'level'],
]);
add('bram', 'Last Light. Bram drives home with the last drones, and somebody shoots at him.', [
  ['ll.pickup', "That's me in the pickup. Stay close.", 'dry, engine noise, bouncing over a field. Not frightened, annoyed'],
  ['ll.notus', "The one behind me isn't one of ours.", 'dry, as if he mentions the weather'],
  ['ll.wasme', 'That one was me.', 'patient', { ctx: 'The pilot has just hit Bram by mistake. The pickup survives.' }],
  ['ll.power', 'There goes the power.', 'dry aside', { ctx: 'A shell took a power pole, the wires come down.' }],
  ['ll.barn', "Barn's open at both ends. Keep to the middle.", 'quick, helpful, he has done this before'],
  ['ll.door', "Nice. I've dented that door twice.", 'real respect, hidden well', { ctx: 'The pilot flew through the barn behind him.' }],
  ['ll.hand', 'They got the pickup. And my hand.', 'through his teeth, still dry', { tag: '[exhales]' }],
  ['ll.coffee', 'Thanks. I mostly use that one for coffee.', 'in pain, making light of it', { ctx: 'His left hand is hurt, and the jeep has just been stopped.' }],
  ['ll.wehave', "Eight drones and one pilot. That's all we've got left.", 'gruff, a statement and not a complaint. Out of breath from the drive', { ctx: 'The last one behind the pickup is stopped. The pilot sits in the back.' }],
  ['ll.goodday', 'Eight drones in the back and nobody behind me. Good day, so far.', 'as cheerful as he gets, which is not very', { unused: true }],
  ['ll.atfarm', "I'm at the farm.", 'puts two and two together', { ctx: 'Odell has just said that two trucks are headed for the farm.' }],
  ['ll.outback', "They're shooting out the back. Don't fly straight.", 'quick advice'],
  ['ll.cellar', "They're in the yard. I'm in the cellar. It's only got the one door.", 'low voice, trying not to be heard. The joke is that there is no way out'],
  ['ll.hatch', "They got in. I've pulled the hatch shut. My hand's a mess.", 'out of breath, low', { tag: '[exhales]' }],
  ['ll.water', "There's the water.", 'after a long silence, almost to himself', { ctx: 'The gas station has blown up, and last of all the water tower falls.' }],
  ['ll.eaten', 'Tully. Has Joss eaten?', 'casual on purpose. It is the only thing he ever asks. Joss is his sister\'s son'],
  ['ll.empty', "That's the truck empty. Give me a second, there's more in the barn.", 'unhurried', { ctx: 'The pilot has used all the drones and goes back to a checkpoint.' }],
]);
many('bram', 'Last Light. The pilot has lost a drone on the hill.', 'll.lost', 'dry, no reproach', [
  'I put numbers on them. That one was four.',
  "Take your time. I've nowhere else to be.",
  "You only have to hit the building. I've seen it done.",
]);
add('tully', 'Last Light. Tully is in the trench, a long way off.', [
  ['ll.behind', 'Odell, it\'s Tully, in the trench. Is it right that there\'s people behind us?', 'starts too fast, gets hold of himself'],
  ['ll.asleep', "He's asleep, Bram.", 'softer, he knows why Bram asks'],
  ['ll.fog', "Fog's coming in down here.", 'looks up from something. Uneasy, does not say so'],
]);

// Last Light, the parts that can be lost (28 December). New lines, not recorded.
add('bram', 'Last Light. The jeep behind him is shooting his pickup to pieces. He gets more and more pressed, and never asks for help.', [
  ['ll.glass', "There goes the back window.", 'dry, but he ducked. Engine noise, bouncing', { ctx: 'The first damage to his pickup.' }],
  ['ll.smoking', "Something's smoking, and I gave it up in March.", 'tighter now, eyes on the mirror', { ctx: 'The engine has been hit.' }],
  ['ll.tire', "Tire's on fire. I can't shake him, Magpie.", 'the first time he sounds afraid. No joke', { ctx: 'Seconds from the end. The pilot has to act now.' }],
]);
add('tully', 'Daybreak. It went wrong, and the pilot is back at the checkpoint.', [
  ['db.again.joss', "Once more. He's still out there. Please.", 'whispers. He has never said please on the radio', { ctx: 'The scouts found Joss, the youngest in his squad.' }],
  ['db.again.pit', "Once more. They're still in that hole.", 'tight, keeps it short', { ctx: 'The machine gun got the two in the crater.' }],
  ['db.cage', "They've welded a scrapyard on it. And it turns it at you.", 'quick, almost admires it', { ctx: 'The last tank has a wall of scrap on the turret, and keeps it between itself and the drone.' }],
  ['db.again.ours', 'Once more. And not so close to us.', 'level, he does not blame the pilot', { ctx: 'The pilot hit his own side.' }],
]);
add('odell', 'Daybreak. The line of tanks. The battery has one salvo.', [
]);
add('bram', 'Last Light. He drives for the barn. Machine guns on both sides of the field open up.', [
  ['ll.covered', "They've got the whole field covered. Barn's the only way in.", 'quick and clear, he is about to do it himself', { ctx: 'The pilot has to fly through the barn too.' }],
]);
add('odell', 'Last Light. It went wrong, and the pilot is back at the checkpoint.', [
  ['ll.again.jeep', 'Again. The jeep first, Magpie.', 'low, even. No reproach', { ctx: 'The jeep destroyed the pickup.' }],
  ['ll.again.house', 'Again. Straight through the barn, then the first truck.', 'low, even, quick', { ctx: 'The trucks got to the house where Bram hides.' }],
  ['ll.again.warned', 'Again. Get up beside it this time.', 'low, even', { ctx: 'The truck got home to Colver.' }],
  ['ll.again.tank', "Again. The net first. They won't wait for us.", 'low, even', { ctx: 'The tank drove away from Colver before the fuel burned.' }],
  ['ll.net', "They've hung a net over our side of it. One drone to open it, one to burn it. Or go all the way around.", 'practical, reads what she sees', { ctx: 'The fuel tanks at Colver.' }],
  ['ll.again.own', 'Again. Green roof is ours.', 'low, even', { ctx: 'The pilot hit the pickup himself.' }],
]);
// Last Light, the way home in the back of the pickup (29 December). New lines, not recorded.
add('bram', 'Last Light. He drives, and shouts to the pilot who sits in the back. Somebody is right behind them.', [
  ['ll.up', "Get one up, Magpie! He's right behind us!", 'shouts over his shoulder, engine and wind. Pressed, not afraid', { ctx: 'The first line of the mission. Rounds hit the bodywork.' }],
  ['ll.two', 'Two more! One each side!', 'shouts, eyes on the mirrors'],
  ['ll.bikes', 'Motorcycles! Both sides!', 'shouts, engine and wind', { ctx: 'They come right up to the bed and throw charges into it.' }],
  ['ll.loop', "I'm not leading them home. Going round.", 'has made up his mind, dry again', { ctx: 'He drives past his own house and out on the field again.' }],
]);
add('odell', 'Last Light. She sees it all from above, and says who is coming.', [
  ['ll.gun', 'Gun truck, behind the wall!', 'quick, a warning that comes just in time', { ctx: 'They have just come out of the barn, and it waits on the other side.' }],
  ['ll.carrier', "Carrier behind you. It's only thin at the back and sides.", 'level, a little slower than usual'],
  ['ll.notfront', 'Not the front. Get round it.', 'short, quick', { ctx: 'The drone went off against steel, and it drives on.' }],
  ['ll.again.rocket', 'Again. The launcher first.', 'low, even', { ctx: 'A rocket took the pickup.' }],
  ['ll.again.bikes', 'Again. Stop them before they reach the truck.', 'low, even', { ctx: 'The motorcycles blew up the pickup.' }],
  ['ll.again.side', 'Again. From the side this time.', 'low, even', { ctx: 'The carrier took the pickup.' }],
]);

// ==== 2. DAYBREAK ====
add('joss', 'Daybreak. He lies alone in a hole in the fog, the enemy a few meters away.', [
  ['db.dont', "Don't answer. They're walking right past me.", 'whispering, scared but precise', { tag: '[whispers]', ctx: 'The first line of the mission.' }],
  ['db.boots', 'I can see their boots.', 'barely a breath', { tag: '[whispers]' }],
  ['db.close', "That was close. There's more of them.", 'whispering, shaken, keeps going', { tag: '[whispers]', ctx: 'The drone exploded close to him.' }],
  ['db.that', "That's it. There's more of them.", 'whispering, quick, a flash of hope', { tag: '[whispers]' }],
  ['db.north.j', 'Engines. More than one. Due north, on the road.', 'low, concentrated. He is back in the trench and good at this'],
  ['db.tracks.j', "Tracks. Further east. That one's heavier.", 'low, sure of it'],
]);
const WHISPER = 'whispering, one short fact, breath held. Part of a report in three pieces: "Twenty meters. North-east. Two of them."';
add('joss', 'Daybreak. How far away the nearest pair is, which way, and how many. Played one after another.', [
  ...[5, 10, 15, 20, 30, 40].map((n) => ['db.far.m' + n, Word(n) + ' meters.', WHISPER, { tag: '[whispers]' }]),
  ...[['n', 'North.'], ['ne', 'North-east.'], ['e', 'East.'], ['se', 'South-east.'], ['s', 'South. Behind me.'], ['sw', 'South-west.'], ['w', 'West.'], ['nw', 'North-west.']].map(([k, t]) => ['db.way.' + k, t, WHISPER, { tag: '[whispers]' }]),
  ['db.two', 'Two of them.', WHISPER, { tag: '[whispers]' }],
  ['db.one', 'One left.', WHISPER, { tag: '[whispers]' }],
]);
add('tully', 'Daybreak. Nine people in a trench built for thirty, half an hour before sunrise.', [
  ['db.nothim', "Joss is seventy meters out in front of us. Hit them. Not him.", 'quick, tense, the last two words slower'],
  ['db.joss', 'Joss?', 'quiet, afraid of the answer', { ctx: 'Joss has stopped answering.' }],
  ['db.comein', 'Joss, come in.', 'tries to sound like procedure'],
  ['db.home', 'Joss, come home. Run.', 'fast, urgent, not shouting'],
  ['db.whole', "Yes. He's in one piece.", 'relief, out of breath', { ctx: 'Answer to Bram: "Was that Joss?"' }],
  ['db.lights', 'Lights on the road. Two pairs.', 'quick, low'],
  ['db.jumping', "They're jumping off. Forty meters out.", 'fast'],
  ['db.burning', "First one's burning.", 'fast, a little surprised'],
  ['db.wait', "Don't shoot at the noise. Wait till you see them.", 'to his own people, holding them together'],
  ['db.right', 'Watch the right side.', 'short order'],
  ['db.carrier', "The carrier's still sitting there. It has to go.", 'pressed'],
  ['db.pinned', "Machine gun on the left. It's got us pinned.", 'loud, over noise'],
  ['db.flashes', 'Left side. All I can see is the flashes.', 'fast'],
  ['db.moreright', "More on the right. We've got those.", 'fast, more sure than he is'],
  ['db.belts', "He's changing belts. Listen.", 'sudden hush'],
  ['db.stop', 'Why did they stop?', 'half a whisper. The quiet is worse than the noise'],
  ['db.colver', 'The ones from Colver.', 'recognizes them, heavy', { ctx: 'The vehicles that got away yesterday stand in a line in front of him.' }],
  ['db.nothing', "I can't hear anything. I can't see anything.", 'after a barrage, stunned, too loud'],
  ['db.alive', "One of them's still alive.", 'no breath left'],
  ['db.straight', "It's coming straight at us.", 'quiet, disbelieving', { ctx: 'The last tank, forty meters away.' }],
  ['db.move', 'Out of the way. Out of the way.', 'shouting to his people'],
  ['db.few', "There's too few of us. Back to the road. Everyone.", 'he hates it, but it is an order'],
  ['db.bags', "We're behind the bags. This far and no further.", 'out of breath, steadier than before'],
  ['db.in', "They're in the trench. Left of Duggan.", 'fast, sharp'],
  ['db.in2', "They're at the bags.", 'fast, sharp'],
  ['db.again', "We can't get them out. Once more, Magpie, before they get here.", 'desperate, keeps it short', { ctx: 'The mission goes back to a checkpoint.' }],
  ['db.behind', "It's behind us. One more time.", 'empty', { ctx: 'The tank got through. Back to a checkpoint.' }],
  ['db.call', 'Sound off.', 'worn out, formal. It is over', { ctx: 'Roll call after the battle.' }],
  ['db.still', "Still with us. Can't talk right now.", 'gentle', { ctx: 'Roll call. Answers for somebody who is wounded.' }],
  ['db.nobike', "We don't have a motorcycle.", 'slowly, not understanding yet'],
]);
add('tully', 'Daybreak. It has gone quiet, and he has counted his people.', [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ['db.birds.n' + n, n === 1 ? "There's just me. I can hear birds." : `There's ${word(n)} of us. We can all hear birds.`, 'hushed, puzzled']));
const MEN = ['joss', 'sabine', 'duggan', 'kemp', 'rafferty', 'pike', 'linden', 'vance'];
const CALM = 'reads a name from a list, waits for the answer. Everybody is listening';
for (const m of MEN) {
  const n = SPEAKERS[m].name;
  add('tully', 'Daybreak.', [
    ['db.hit.' + m, `${n}'s hit.`, 'fast, over noise', { ctx: 'One of his people is wounded.' }],
    ['db.name.' + m, `${n}.`, CALM, { ctx: 'Roll call. Sometimes nobody answers.' }],
  ]);
  if (m !== 'joss')
    add('tully', 'Daybreak.', [
      ['db.gone.' + m, `We lost ${n}.`, 'flat, has no time for it now', { ctx: 'One of his people has died.' }],
      ['db.ours.' + m, `That was ${n}. That was one of ours.`, 'cold. Not shouting, which is worse', { ctx: 'The pilot has just killed one of his own.' }],
    ]);
  if (m !== 'sabine') add('sabine', 'Daybreak. She has reached a wounded man in the trench.', [['db.patched.' + m, `${n}'s patched up. Going to make it.`, 'short of breath, working']]);
}
add('joss', 'Daybreak. They have found him, and he runs for the trench with all of them after him. The drone is all he has.', [
  ['db.run.up', "They're shooting at you now. I'm running.", 'out of breath, up on his feet already'],
  ['db.run.up2', "They're off me. Going.", 'out of breath, fast'],
  ['db.run.pin', "I'm pinned. Get them off me.", 'flat on his face, rounds going over him'],
  ['db.run.pin2', "I can't get up. They're close.", 'flat on his face, more scared than the first time'],
  ['db.run.fell', "I fell. I'm fine. I'm fine.", 'the air knocked out of him'],
  ['db.run.wire', "I'm at the wire. I have to crawl.", 'so close to home that he hardly dares to say it'],
]);
add('odell', 'Daybreak. Joss runs for the trench, and she sees who is after him.', [
  ['db.run.found', "They've seen him. Dive at them, Magpie. Make them shoot at you.", 'fast and clear. There is no time to say it twice'],
  ['db.run.west', "Two more on the left. They're cutting him off.", 'fast'],
  ['db.run.learn', "That one doesn't duck any more. Pick another.", 'fast, already looking for the next one'],
]);
add('tully', 'Daybreak. Joss is through the wire. At last they can shoot.', [['db.run.clear', "He's clear. Fire. Fire.", 'he has waited a whole minute to say it']]);
add('odell', 'Daybreak. She sees only gray from the search drone.', [
  ['db.noanswer', "He's not answering, Tully. I hear engines.", 'gentle for half a sentence, then back to work'],
  ['db.north.o', 'Engines. More than one. Due north, on the road.', 'concentrated', { ctx: 'She has to do Joss\'s job, because he is gone.' }],
  ['db.smoke', "They're laying smoke on top of the fog. Somebody doesn't want to be counted.", 'dry. Counting is what she does'],
  ['db.waiting', "There are more behind them with engines running. They're waiting for something.", 'thinking aloud'],
  ['db.tracks.o', "Tracks. Further east. That one's heavier.", 'concentrated'],
  ['db.tracers', 'Follow the tracers back. And not from the front.', 'a teacher\'s calm'],
  ['db.tracersin', 'Follow the tracers back, Magpie. Wait for the belt, then go.', "a teacher's calm, a little faster than she wants"],
  ['db.holes', 'It shoots through the holes. So those are open.', 'dry, works it out', { ctx: 'The gun stands behind three walls. Everything around them is covered.' }],
  ['db.rearonly', "It keeps the cage towards you. You won't outrun it.", 'quick, already sure'],
  ['db.itsmoke', "Smoke. It can't see you. Change sides and go in.", 'quick, a teacher even now'],
  ['db.lure', "They can't see you, but they can hear you. Lead them off him.", 'quiet, quick, works it out as she says it'],
  ['db.bang', "They're running for the bang. Flare's up. He can't move.", 'level, warning'],
  ['db.light', "It's getting light. He has to move.", 'tight'],
  ['db.dugin', "It's dug in. You have to come at it from behind.", 'patient, says it once'],
  ['db.listen', 'Listen.', 'almost a whisper'],
  ['db.dontknow', "I don't know.", 'honest, and she does not like it', { ctx: 'Hollis asks what the sun will show when the fog lifts.' }],
  ['db.seeyou', 'Yes. And now they can see you too, Magpie.', 'quiet warning'],
  ['db.illpoint', "Then I'll point.", 'no reproach', { ctx: 'The pilot did not choose a target for the salvo in time.' }],
  ['db.tullydown', "Tully's down. That was our own.", 'cold and quiet', { ctx: 'The pilot has killed the squad leader.' }],
  ['db.turning', "They're turning around.", 'lets go of a breath she has held for an hour', { tag: '[exhales]' }],
  ['db.bike', "Tully. There's a motorcycle track in the tree line behind you.", 'careful. She has seen something'],
  ['db.awhile', "No. He's been standing there a while.", 'lets it sink in. The last line of the mission'],
]);
add('odell', 'Daybreak. The fog lifts, and all the vehicles from Colver stand there. It is the number that was missing yesterday.', [8, 9, 10, 11, 12, 13, 14].map((n) => ['db.count.n' + n, Word(n) + '.', 'one word. The number she has carried since yesterday']));
add('bram', 'Daybreak. He is at the workbench, listening on the radio.', [
  ['db.wasjoss', 'Was that Joss?', 'quick, forgets to sound casual'],
  ['db.good', 'Good.', 'one word, everything in it', { ctx: 'Joss answered at roll call.' }],
  ['db.empty', "That was the last one on the bench. I'm building as fast as I can.", 'working with his hands while he talks', { ctx: 'The pilot is out of drones. Back to a checkpoint.' }],
]);
add('sabine', 'Daybreak. She lies in a crater with Kemp, under a machine gun.', [
  ['db.crater', "Sabine here. We're in the crater. Kemp's hit, and we can't get out.", 'low, practical, tracers overhead'],
  ['db.here', 'Still here.', 'dry, tired'],
  ['db.cold', "He's cold.", 'quieter than she meant to'],
  ['db.blood', "Kemp's losing a lot of blood. I need a minute we don't have.", 'controlled, but only just'],
  ['db.going', "It's quiet. We're going now.", 'decided, one breath'],
  ['db.alone', "I'm coming in alone.", 'flat'],
  ['db.inside', "We're in. He's breathing.", 'out of breath', { tag: '[exhales]' }],
  ['db.inalone', "I'm in.", 'flat, out of breath'],
  ['db.still.s', "Still with us. Can't talk right now.", 'gentle', { ctx: 'Roll call. Answers for her patient.' }],
]);
add('hollis', 'Daybreak.', [
  ['db.sun', "Odell. Sun's up. What am I going to see when it burns off the fog?", 'low, she fears the answer'],
  ['db.battery', 'I have one battery and one salvo. Ready in ten seconds.', 'exact. It cost her something to get it'],
  ['db.point', 'Ready. Magpie, you point.', 'short. Hands over the only thing she has'],
  ['db.heads', 'Rounds on the way. Keep your heads down.', 'level'],
  ['db.odell', 'Odell?', 'one word, quiet', { ctx: 'After the battle. She wants to know if it is over.' }],
  ['db.rest', 'Rest while you can.', 'kind, and she knows more than she says'],
]);
// the lights in the fog. .j is Joss, .o is Odell when he is gone
for (const [w, by, how] of [['j', 'joss', 'whispers, back in the trench, listening with his eyes shut'], ['o', 'odell', 'concentrated. She does the job Joss should have done']])
  add(by, 'Daybreak. Headlights in thick fog. Only some of them have an engine under them.', [
    ['db.five.' + w, 'Five pairs of lights. I can only hear two engines.', how + '. Slowly, after counting twice'],
    ['db.behindit.' + w, "But there's an engine there. Right there. Behind it.", how + '. Does not trust it at first', { ctx: 'The truck with the lights on is empty.' }],
    ['db.oneleft.' + w, 'One engine left.', how],
    ['db.noengine.' + w, 'No engines.', how + '. Lets the breath go'],
    ['db.nearright.' + w, 'One of them is close. On the right.', how + ', faster'],
    ['db.nearmid.' + w, 'One of them is close. Straight ahead.', how + ', faster'],
    ['db.nearleft.' + w, 'One of them is close. On the left.', how + ', faster'],
  ]);
add('odell', 'Daybreak. She sees what the drone sees. Lights in the fog, and most of them are bait.', [
  ['db.three', 'Then three of them are nothing. Go in and look, Magpie.', 'works it out while she talks'],
  ['db.flare1', 'Flare. Get down behind something, Magpie.', 'fast, sharp. In two seconds they can all see the drone'],
  ['db.flare2', 'Flare. Down.', 'fast'],
  ['db.poles', 'Two lamps on a stick. Leave it.', 'dry'],
  ['db.poles2', 'Another stick.', 'dry, already looking at the next one'],
  ['db.lanterns', 'That car burned last week. Somebody hung lanterns in it.', 'a little impressed, against her will'],
  ['db.men', "Men in the back. That's a real one.", 'quick, sharp'],
  ['db.nobody', "Nobody in the back. Nobody at the wheel.", 'slower on the second half. Something is wrong with it'],
  ['db.pushing', "There. Behind it, no lights. It's pushing the truck.", 'fast. Now she sees it'],
  ['db.stillruns', 'That one was empty. The engine is still running.', 'level, no blame'],
  ['db.wrong', 'That was a lamp on a stick.', 'level. She lets him think about it'],
  ['db.wrong2', 'And that was another one.', 'very dry'],
  ['db.tell.sway', "Lamps on a stick sway. A truck bounces. Watch how they move.", 'low, patient. She has thought about what went wrong'],
  ['db.tell.push', "Nobody drives the empty one. Something is behind it, with no lights.", 'low, sure of it now'],
  ['db.tell.ear', "Two of them have an engine. Listen first, then look.", 'low, patient'],
  ['db.again.lights', 'Again. Look at them before you hit them.', 'low, even', { ctx: 'The wrong lights were hit, and the real one got through.' }],
]);
add('odell', 'Daybreak. The fog has lifted. She measures the enemy line from the picture of a drone that flies along it, very low, under fire.', [
  ['db.along', "It's too long for one point. Fly along it, Magpie. Low, close, end to end. I'll count.", 'a surveyor at work. The last three words are a promise'],
  ['db.along2', 'Same line. End to end. Go.', 'short'],
  ['db.gunfront', 'Gunner. Pass behind that one.', 'clipped, breaks into her own counting', { ctx: 'A gunner stands on the next truck and covers everything in front of it.' }],
  ['db.gunback', 'Gunner on the back. Pass in front.', 'clipped, breaks into her own counting'],
  ['db.high', 'Too high.', 'clipped, in the middle of counting'],
  ['db.wide', 'Too wide.', 'clipped, in the middle of counting'],
  ['db.slow', 'Too slow.', 'clipped, in the middle of counting'],
  ['db.enough', "That's enough to fire on. Come home over the trench, or go again.", 'quick. It is his choice'],
  ['db.markit', "That's enough. Now hit one of them. The battery fires on your smoke.", 'quick. The order they have been waiting for'],
  ['db.notenough', "That's not enough. Turn around.", 'quick, no blame'],
  ['db.lostrun', 'I lost the picture. From the start.', 'swallows it, goes on'],
  ['db.again.run', "Again. I need them all in one run.", 'low, even', { ctx: 'The battery had to move before she had measured enough of the line.' }],
]);
add('odell', 'Daybreak. She counts vehicles out loud while the drone passes them at eighty kilometers an hour, half a second for each. Same rhythm every time.', NUM.slice(1, 15).map((w, i) => ['db.m.n' + (i + 1), cap(w) + '.', i < 6 ? 'one word, flat, working' : 'one word, a little tighter than the one before']));
add('hollis', 'Daybreak. The fog is gone and the whole enemy line stands there.', [['db.battery1', 'I have one battery and one salvo. In a minute it has to move.', 'exact. It cost her something to get it']]);
add('linden', 'Daybreak. A marksman in the fog.', [
  ['db.less', 'One less.', 'low, unmoved'],
  ['db.noshot', "I can't see anything to shoot at.", 'low, irritated'],
]);
add('rafferty', 'Daybreak.', [['db.howmany', 'How many are there?', 'nervous, talks when he is nervous']]);
add('pike', 'Daybreak.', [
  ['db.yesterday', 'More than yesterday.', 'sour'],
  ['db.twenty', 'Here. Rafferty owes me twenty.', 'deadpan. The only joke of the morning', { ctx: 'Roll call. They have quarreled over a card game all night.' }],
]);
add('vance', 'Daybreak.', [
  ['db.holding', "What I'm holding is what I've got.", 'quick, low on ammunition'],
  ['db.bandage', "Bandage is on. I think it'll hold.", 'unsure. He is the radio man, not a medic', { ctx: 'Sabine is out, so he does it.' }],
]);
add('duggan', 'Daybreak. He feeds the machine gun.', [['db.lastbox', 'Last box.', 'deep, slow, no drama']]);
const HERE = { duggan: 'deep, slow', sabine: 'short, tired', kemp: 'weak, but it is him', rafferty: 'almost cheerful', pike: 'sour', linden: 'low', vance: 'quick', joss: 'his voice breaks a little. First time we hear him speak out loud' };
for (const m of ['duggan', 'sabine', 'kemp', 'rafferty', 'pike', 'linden', 'vance', 'joss']) add(m, 'Daybreak. Roll call after the battle.', [['db.present.' + m, 'Here.', HERE[m]]]);

// ==== 10. THE FRONT LINE ====
// The last night and the dawn after it. fr2.: the parts from before 0.9.1 were called fr., and most of them are not said any more.
add('odell', 'The Front Line. The last night. Everything they have left comes over the field.', [
  ['fr2.at.all', "That's everything they have left. All of it, and all of it's moving.", 'quiet, she has counted them'],
  ['fr2.at.top', "There's no roof on the carriers. Come down on them.", 'quick, she has just seen it'],
  ['fr2.at.last', 'One left. It has to stop here.', 'low, very clear'],
  ['fr2.di.in', "They're in the trench. Three groups, coming along it from the left.", 'fast. She has never sounded like this'],
  ['fr2.di.under', "I can't see them under the covers. You have to go in there.", 'quick, honest'],
  ['fr2.di.two', 'Two groups left.', 'short'],
  ['fr2.di.one', 'One left. They can hear them now.', 'short, tight'],
  ['fr2.di.quiet', "It's quiet. Wait. There's something else in the air.", 'the first half lets go, the second half does not'],
]);
add('odell', 'The Front Line. Two drones left over the empty field: ours, and the one that has hunted us for a week.', [
  ['fr2.hu.killer', 'One left. The one that killed Magpie.', 'low, she has known it all night', { ctx: 'The last attack is over. The red light is still in the air.' }],
  ['fr2.hu.here', "One left. It's that one.", 'low, she has known it all night', { unused: true }],
  ['fr2.hu.shake', "It's right behind you. Go through something tight, and turn the moment you're out.", 'fast, but every word is clear'],
  ['fr2.hu.hurt', "It's hurt, and it's running. Go through after it.", 'quick, low. Now it is the other way round'],
  ['fr2.hu.left', 'You always go left. It knows that.', 'quiet and exact, a warning', { ctx: 'The enemy pilot waits where our pilot usually comes from.' }],
  ['fr2.hu.right', 'You always go right. It knows that.', 'quiet and exact, a warning', { ctx: 'The enemy pilot waits where our pilot usually comes from.' }],
  ['fr2.hu.same', 'You come in the same way every time. It knows that.', 'quiet and exact, a warning'],
  ['fr2.hu.waits', "It's waiting. So make it wait.", 'slowly, she has just seen how it can be done'],
  ['fr2.hu.alone', "You're alone up there, Magpie. I've looked twice.", 'after a long silence. Relief, and she hardly dares to say it'],
]);
add('hollis', 'The Front Line. Dawn, day eighteen. The relief, six days late.', [['fr2.en.road', "That's the relief. They're on the farm road.", 'quiet. She has waited for this longer than she has said']]);
add('tully', 'The Front Line. Dawn, and it is over. One drone is left in the air with nothing to do.', [
  ['fr2.en.sat', 'Put it down here, Magpie. This is where she sat.', 'worn out and warm. The second sentence softer, and no sob in it', { ctx: 'Dawn, it is over. The last drone comes in over the trench, to the place where the first Magpie sat.' }],
  ['fr2.en.land', "Put it down here, Magpie. There's room.", 'worn out and warm, almost a smile', { unused: true }],
  ['fr2.en.here', 'Here.', 'plain, tired. He stands in front of the others'],
]);
// She reads them slowly, and she waits just as long after the ones who do not answer
for (const n of ['Tully', 'Joss', 'Sabine', 'Duggan', 'Kemp', 'Rafferty', 'Pike', 'Linden', 'Vance'])
  add('odell', 'The last roll call. Odell reads the names of the squad, one by one. Some of them may not answer.', [['fr2.en.' + n.toLowerCase(), n + '.', 'even and unhurried, reads it from a list']]);
add('odell', 'The end of the roll call, after the nine.', [
  ['fr2.en.bram', 'Bram.', 'a little slower than the others'],
  ['fr2.en.magpie', 'Magpie.', 'a question, almost. She has never asked it before'],
]);

// ==== 3. UNDER THE CANOPY ====
// Midday, day 12. Three messengers on motorcycles on their way home through the woods behind our line. Tully's squad is on the road to Tarn.
add('odell', 'Under the Canopy. She sees the wood from above, and the riders only when they cross a gap in the crowns.', [
  ['uc.there', 'There. On the forest road. Stay on him, Magpie.', 'already in the middle of it, clear and quick'],
  ['uc.three', "Three of them. They've been behind us since before the fog.", 'she has thought about it all morning, and does not like it'],
  ['uc.draw', 'No. They draw.', 'three words. Worse than shooting', { ctx: 'Hollis asks if they shoot.' }],
  ['uc.back', 'He looks over his shoulder before he turns. Wait for it.', 'she has seen the pattern, passes it on'],
  ['uc.off', "He's off the road! In between the trunks.", 'surprised, quick'],
  ['uc.on', "Back on the road, farther up. He goes around. You don't have to.", 'works it out while she says it'],
  ['uc.high', 'They see you above the trees. Get down.', 'sharp and quick, over the noise of guns', { ctx: 'The pilot has climbed over the crowns, and soldiers in the glades open fire. The first time only.' }],
  ['uc.crowns', "They're in the glades, and they only see what's above the crowns. Stay under.", 'level, exact, no reproach', { ctx: 'The soldiers in the glades have shot a drone down above the trees. The first time only.' }],
  ['uc.edge1', 'Two hundred meters to the edge.', 'reads off a number, a little faster than usual'],
  ['uc.edge2', "Two hundred meters left. It's getting lighter.", 'tight'],
  ['uc.edge3', 'Two hundred meters. This is the last of the wood.', 'tight, almost sharp'],
  ['uc.stop1', "That's one. Two left.", 'counts, level'],
  ['uc.still', 'The second one has switched off. Somewhere along the footpath. He knows you can hear him.', 'quieter now, as if he could hear her too'],
  ['uc.ticks.o', "I can't tell you closer than that. Go slowly, and look.", 'honest, she misses the boy', { ctx: 'Joss is gone, so nobody can hear where the engine is.' }],
  ['uc.starts', 'There he goes. On the footpath, between the trees.', 'quick'],
  ['uc.himself', "He's lost his nerve. He's moving.", 'quick', { ctx: 'The pilot did not find him, he starts by himself.' }],
  ['uc.brook', "There's a brook ahead. He'll have to jump it.", 'quick, a surveyor who knows the ground'],
  ['uc.stop2', "That's two.", 'counts, level'],
  ['uc.up', "Something's coming up over the crowns, Magpie. It isn't ours.", 'low, very clear'],
  ['uc.behind', 'It got you from behind. It will do that again.', 'level, no reproach', { ctx: 'The hunter drone took the pilot.' }],
  ['uc.shaken', "Nothing behind you now. And I hear the third one.", 'lets go of half a breath, then back to work'],
  ['uc.around', "You went around. Out there it has room. Go under the tree.", 'level, exact', { ctx: 'The pilot missed the gap and the hunter drone took him.' }],
  ['uc.slow', "Slow down. He can hear you just as well as you can hear him.", 'almost whispering, urgent'],
  ['uc.crew2', "There's the tarp. Go in under it.", 'quick, very clear', { ctx: 'The pilot is through the last gap, and sees the two who launch the hunter drones.' }],
  ['uc.last', "One more. Right behind you.", 'quick, very clear'],
  ['uc.coming', "He's started. He's coming your way.", 'quick, quiet'],
  ['uc.bridge', "The bridge is down. Now he has to walk through.", 'a small, hard satisfaction'],
  ['uc.third', "The third one's waiting by the old logging track. He's the fast one, and he has to get over the bridge.", 'quick, she lays it out'],
  ['uc.friends', "He's got friends on the far side, with a machine gun. They're covering it for him.", 'warning, exact'],
  ['uc.round', "Take the bridge before he gets there, or go around them and wait. Your choice.", 'patient, says it once'],
  ['uc.alone', "He's past them. Now he's alone.", 'quiet, close'],
  ['uc.stop3', "He's down. There's a bag.", 'slows down in the middle. She has seen something'],
  ['uc.map', "A map. It isn't of us.", 'slowly, she is reading'],
  ['uc.tarn', "It's Tarn. Every street. Every cellar.", 'a professional. It is a good map, and that is what is wrong with it'],
  ['uc.ring', "Somebody's put a ring around one of the blocks. Twice.", 'careful'],
  ['uc.nine', 'Number nine. And a time.', 'two short facts'],
  ['cn.another', "There's another one. It isn't coming.", 'low, puzzled', { ctx: 'A second enemy drone hangs still in the last gap and looks at the pilot. It does not attack.' }],
  ['cn.looking', 'Looking.', 'one word, after a while', { unused: true }],
  ['cn.killer', "That's the one that killed Magpie. It wants the pilot, not the drone.", 'very low, afraid to be heard, and quite sure', { ctx: 'The red light hangs still in a gap in the wood and looks at us, while she says it.' }],
  ['cn.motor', 'I know that motor. It was on her picture.', 'quiet. It has just left. Her is Teague, the pilot before you', { unused: true }],
]);
add('tully', 'Under the Canopy. On the road to Tarn with the squad, in the back of a truck. The engine is heard under the voice.', [
  ['uc.hear', 'Are those motorcycles? In our wood?', 'talks over the engine, half a laugh that stops'],
  ['uc.which', 'Which one?', 'casual. He does not know yet'],
  ['uc.sleep', "Odell. That's where we're sleeping tonight.", 'the speed goes out of him. Quiet'],
]);
add('hollis', 'Under the Canopy.', [
  ['uc.shoot', 'Do they shoot?', 'short'],
  ['uc.none', 'Then none of them gets out of that wood.', 'decides'],
  ['uc.what', 'What is it?', 'low'],
  ['uc.stopthem', 'Tully. How far have you got?', 'forces her voice to be level. Last line of the mission'],
]);
add('bram', 'Under the Canopy. He built the drone that is being hunted.', [
  ['uc.barn', "It's faster than you, and it turns like a barn.", 'a mechanic about somebody else\'s work'],
  ['uc.crew', "Two men launch those. They're under a tarp on the path, past the last fallen tree.", 'a mechanic who has worked it out, quick'],
  ['uc.gap', "Go under the fallen trees, where the motorcycles go. It's too wide for that.", 'quick, for him'],
  ['uc.wide', "Told you. That one's kindling.", 'dry, pleased'],
  ['cn.doing', "What's it doing?", 'low', { unused: true }],
  ['cn.name', 'We had a bird like that at home. Nightjar. All you ever saw was the eyes.', 'unhurried, dry. The only time anybody explains the name'],
]);
add('joss', 'Under the Canopy. He is with Odell now, with the headphones on.', [
  ['uc.ticks', "A hot engine ticks. I can hear it. By the path, where it bends.", 'whispers. This is what he is good at'],
]);
// ==== 4. BLOCK 9 ====
// Joss is the one who hears them. If he is dead, Tully has to listen, and he hears less: the same line with .t at the end.
add('odell', 'Block 9. Low sun, she looks at the front of the apartment block.', [
  ['bl.blue', 'The blue blanket is ours. Everything else is theirs.', 'level, exact. Comes at once, the pilot is already flying'],
  ['bl.beside', "There's an open window right beside it. In there, and out through the door behind.", 'level, points the way'],
  ['bl.landing', "The lowest landing hangs by a few bars. Bring it down, and nobody else gets up.", 'level, she knows what holds a building up'],
  ['bl.onlyway', "They cover the whole front from the yard. That window is the only way in.", 'fast, clear'],
  ['bl.back', "They're coming up the stairs. The windows at the back are open, straight into the stairwell.", 'level, a little faster than usual'],
  ['bl.gable', "The window at the east end is open. That's right behind him.", 'level, she has just found it'],
  ['bl.gable2', "Or the front window at the far right, and straight out through the door. You come out beside him.", 'level'],
  ['bl.look', "I can't see the yard from here. Go and look.", 'level, but she does not like it'],
  ['bl.tank', "Tank. In the yard. The turret's coming round.", 'fast for once'],
  ['bl.round', "It's almost round the shed. Now, Magpie. From behind.", 'fast, tight', { ctx: 'The tank will soon see the whole squad.' }],
  ['bl.cage', 'Nothing gets through that cage. The engine is at the back.', 'level, a surveyor reading a plan'],
  ['bl.cageheld', 'The cage took it.', 'flat'],
  ['bl.again', 'Same side again.', 'level', { ctx: 'The tank has been hit in the side and is still moving.' }],
  ['bl.burns', "It's burning. The yard is open.", 'she lets go of a breath'],
  ['bl.column', "There's a column forming up east of town. I count fourteen. They're heading for the Viaduct.", 'level, tired. This is the next mission, and she knows it'],
  ['bl.forpilot', "No. It's here for Magpie. And it's showing them where you are.", 'level, and quicker than she meant', { ctx: 'Tully has asked if the red light over the yard is the pilot.' }],
  ['bl.notus', "No. It's showing them where you are.", 'level, and quicker than she meant', { ctx: 'Tully asks if the red light over the yard is the pilot.', unused: true }],
]);
add('tully', 'Block 9. He and his squad are shut in on the fourth floor.', [
  ['bl.door', "They're right outside. There's a cupboard in front of the door and nothing else.", 'fast, low, over the noise of the door'],
  ['bl.charge', "One of them has a charge. He's going for the door.", 'fast, close to panic'],
  ['bl.came', 'Half past five. Just like it said on the map.', 'whispers, out of breath, no surprise left', { ctx: 'The enemy map from Under the Canopy had a ring around this block, and a time.' }],
  ['bl.came2', 'They came at half past five. They knew which block.', 'whispers, out of breath'],
  ['bl.clear', 'Corridor is clear. Everybody out.', 'fast, relieved, already moving'],
  ['bl.boots.t', 'Somebody on the stairs. Coming up.', 'low. He listens because Joss is not there to do it'],
  ['bl.down', 'Stairs are ours. Down one floor. Quietly.', 'low'],
  ['bl.due', 'Hollis. The relief was due yesterday.', 'careful. He has waited a long time to ask'],
  ['bl.known', 'How long have you known?', 'quiet, no anger yet'],
  ['bl.quiet.t', 'Shh. Behind this wall.', 'a breath, cuts everybody off'],
  ['bl.find', "The caretaker let us in last night. They've got him, on this floor. Find out where.", 'whispers. He will not leave without him'],
  ['bl.him', "That's him. On the floor. Don't blow that room.", 'whispers, fast'],
  ['bl.behind', "They're behind us. In the corridor.", 'whispers, fast'],
  ['bl.behind2', "The two behind us. They're in the room by the corner.", 'whispers, fast', { ctx: 'The room is taken, and two of them fire down the corridor at the squad.' }],
  ['bl.cellar', "The caretaker has a key. The cellar across the yard, with the blue lamp.", 'out of breath, repeats what he is told'],
  ['bl.cut', 'Nobody else is coming up that way.', 'dry, a little impressed'],
  ['bl.top', 'Two more. Top floor.', 'fast'],
  ['bl.keep', "Hang outside the window and make some noise. When they all look at you, we take the door.", 'whispers, he has just thought of it and likes it'],
  ['bl.turned', "They've turned round. A bit more.", 'whispers'],
  ['bl.closer', "One of them isn't looking. Closer.", 'whispers, urgent'],
  ['bl.now', 'Now. Go, go.', 'shouts'],
  ['bl.together', 'All of them. They never looked at us.', 'out of breath, almost laughing'],
  ['bl.gun', "Machine gun at the end of the corridor. We can't get off the stairs.", 'shouting over the gun'],
  ['bl.across', "He's quiet. Across. One at a time.", 'fast'],
  ['bl.gunout', 'The gun is in pieces.', 'shouts, relieved'],
  ['bl.gunnext', "Somebody else is going for it.", 'fast'],
  ['bl.away', 'Away from the wall. Away from the wall.', 'shouts, his voice breaks'],
  ['bl.wall', "The wall's gone.", 'stunned, too quiet', { ctx: 'The whole front of the building has just fallen into the yard. Dust and sunlight.' }],
  ['bl.see', 'We can see you, Magpie.', 'softly. He has never seen the drone from the front before'],
  ['bl.red', "There's a red light out there. Magpie, is that you?", 'softly, still half stunned. The wall has just gone'],
  ['bl.above.t', "They're above us. And below us.", 'fast, he looks up and down'],
  ['bl.stairs', 'The stairs are gone. The only way out is the way the wall went.', 'fast, it is decided already'],
  ['bl.wise', "They've stopped turning around for it. Hit them.", 'fast', { ctx: 'The drone has hung outside for a while, and the enemies no longer let themselves be drawn by the noise.' }],
  ['bl.climb', 'Now. Down the rubble. Watch your feet.', 'fast'],
  ['bl.lamp', "The blue lamp. That's where we're going.", 'low, points it out to the others'],
  ['bl.eyes', 'When it looks at you, we run.', 'quick, to the pilot. This is the plan'],
  ['bl.atus', "It's looking at us.", 'pressed flat, tight'],
  ['bl.atyou', "It's looking at you. Run. Run.", 'shouts to his people'],
  ['bl.cover', "We're behind the bus.", 'out of breath'],
  ['bl.cover2', "We're at the wall.", 'out of breath'],
  ['bl.cover3', 'Behind the shed. One more.', 'out of breath'],
  ['bl.shot', "It's shooting the cover away.", 'close to panic'],
  ['bl.back1', "We can't hold this. Back, back.", 'shouting', { ctx: 'They give up ground.' }],
  ['bl.close', "They're almost through.", 'fast, tight', { ctx: 'The squad is about to lose the position.' }],
  ['bl.count', 'Everybody down? Say your names.', 'worn out. Dark, narrow room, the echo of a cellar'],
  ['bl.yes', 'Yes. You should.', 'quiet. Neither hard nor kind'],
]);
add('hollis', 'Block 9. She has known about the relief for days and has said nothing.', [
  ['bl.late', "They're two days behind.", 'level. She does not dress it up'],
  ['bl.since', 'Since before Colver.', 'low, after a pause. It costs her'],
  ['bl.should', 'I should have told you.', 'quiet, no excuses'],
]);
add('joss', 'Block 9. He listens at doors and through walls.', [
  ['bl.boots', 'Boots on the stairs. Coming up. A lot of them.', 'whispers, exact'],
  ['bl.quiet', "Shh. There's somebody behind this wall.", 'a breath, cuts everybody off'],
  ['bl.heavy', 'Something heavy outside. The glass is shaking.', 'whispers, afraid'],
  ['bl.above', "They're above us. And below us.", 'half aloud, forgets to whisper'],
]);
add('duggan', 'Block 9.', [
  ['bl.cupboard', 'That was a good cupboard.', 'deep, slow, sad about the cupboard'],
  ['bl.cross', "I'm not crossing that.", 'deep, slow, final', { ctx: 'A machine gun fires down the corridor in front of him.' }],
]);
add('rafferty', 'Block 9.', [['bl.debt', 'If you get shot in there I keep the twenty.', 'nervous, talks when he is nervous', { ctx: 'To Pike. He has owed Pike twenty since the card game.' }]]);
add('pike', 'Block 9.', [['bl.debt2', "It's forty now.", 'sour']]);
add('kemp', 'Block 9. The last one across the yard. He limps.', [['bl.last', "I'm coming. I'm coming. Don't hold the door.", 'out of breath, grumbling']]);
add('bram', 'Block 9.', [['bl.eat', 'Have any of you had anything to eat?', 'dry, kind. After everything']]);
for (const m of ['joss', 'sabine', 'duggan', 'kemp', 'rafferty', 'pike', 'linden', 'vance']) add('tully', 'Block 9. One of his people is dead.', [['bl.gone.' + m, `${SPEAKERS[m].name} is gone.`, 'flat, has no time for it now']]);
// ==== THE BRIDGE (story/bridge.js) ====
add('odell', 'The Bridge. Storm. She watches the old viaduct from a hill, and has known it all her life. She does not say so.', [
  ['br.there', "There's your bridge, Magpie.", 'level, rain on her hood', { ctx: 'The first line of the mission.' }],
  ['br.all', "And there's all of them.", 'quieter. Lightning has just shown her the whole column'],
  ['br.wait', "Not yet. If you stop the first one now, the rest just turn around. Let them come out on the bridge.", 'low, holding you back'],
  ['br.now', "Nearly all of them are on it. Now. The one in front.", 'quick, still quiet'],
  ['br.turned', 'Those behind are turning around.', 'level, a small cost'],
  ['br.early', 'Too early. They never came out on it.', 'flat, no blame'],
  ['br.road', "The road's open, and we have nothing ready.", 'flat, empty'],
  ['br.rest', "The two at the back have stopped on the steel. They don't dare go on.", 'level, watching'],
  ['br.engine', "It's pushing the wreck off the edge. The front is all armour. The engine's at the back, where the men are.", 'fast, for her'],
  ['br.armour', 'That was the armour. It only shook. Go behind it.', 'short, urgent'],
  ['br.stalled', 'Engine stopped. That gives us some seconds.', 'relieved, quick'],
  ['br.guns', 'Machine gun on the south bank. You can take it first, but that costs you a drone.', 'thinking aloud'],
  ['br.far', "The last ring's on the far side of the stump. Under the bridge, out over the river, and turn back in.", 'exact, she sees it in front of her'],
  ['br.gap', "They cover everything above the bridge. The open arch is the only way through.", 'certain, a warning'],
  ['br.turn', 'Wait for the gust to pass, then turn.', 'low, helping'],
  ['br.notfirst', "That's a hit, but there's still one driving in front of it.", 'level, corrects without blame'],
  ['br.under', "Their guns can't reach down through the deck. Stay low until you're there.", 'practical, calm'],
  ['br.gust', 'Watch the rain. When it leans over, the wind is right behind it.', 'she has sat in this wind for a day'],
  ['br.close', "The first one's almost over.", 'tighter than usual'],
  ['br.stopped', "That's the first one. The whole row's standing still.", 'satisfied, only just'],
  ['br.reverse', "The last one's worked it out. He's backing up.", 'quick'],
  ['br.low', 'Under the deck and up on the other side. He only looks forward.', 'low, helping'],
  ['br.out', 'He got out the way he came in.', 'flat'],
  ['br.shut', "That's both ends. They're not going anywhere.", 'lets her breath go'],
  ['br.behind', "It's stopped on the south bank. It can see you from there.", 'level, a warning'],
  ['br.doing', "What's that tank doing?", 'puzzled, slow'],
  ['br.no', 'No. No, no.', 'the first time we hear her lose hold of it. Quiet', { ctx: 'A tank pushes the wreck that blocks the bridge over the edge. It falls twenty meters into the river.' }],
  ['br.moving', "They're moving again.", 'back at work, but it cost her something'],
  ['br.three', "Three places. The two piers beside the steel first, then the stump in the middle. There's a white ring on each.", 'exact. She has known this for years'],
  ['br.painted', 'I painted them myself. I used to measure this bridge.', 'as if it was nothing', { ctx: 'Before the war she was a surveyor.' }],
  ['br.moved', "It moved. Everybody on it felt that. They've stopped.", 'hushed'],
  ['br.arch', "There goes the arch. One more, and there's nothing holding the middle.", 'fast, for her'],
  ['br.half', "That's half of it. Once more in the same place.", 'level'],
  ['br.chip', 'Those small ones only scratch it.', 'level'],
  ['br.calm', "It's calm under the arches. Get in there, and then turn.", 'helping, unhurried'],
  ['br.hold', 'You can hold them back with the small ones while you wait.', 'thinking aloud'],
  ['br.more', "There's more of them coming down from the field.", 'counts, does not like it'],
  ['br.none', 'Nobody.', 'one word. She has checked it twice'],
  ['br.yes', 'Yes.', 'too quick'],
  ['br.light', "There's still a light on.", 'very quiet. She has not looked at it for a year', { ctx: 'Her own house, behind what is left of the bridge.' }],
  ['br.foot', "They'll have to walk. All of them.", 'low. It is not good news'],
  ...[1, 2, 3, 4, 5].flatMap((n) => [
    ['br.over.n' + n, n === 1 ? "That's one over." : `That's ${word(n)} over.`, 'counts out loud. Each number costs more than the one before'],
    ['br.away.n' + n, n === 1 ? "That's one that got away." : `That's ${word(n)} that got away.`, 'counts out loud'],
  ]),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => ['br.total.n' + n, Word(n) + '.', 'one word. The number for tomorrow']),
]);
add('hollis', 'The Bridge.', [
  ['br.back', 'Good. Now they can only go back. Close that too.', 'short, a door closing'],
  ['br.itself', 'Odell. Can you take the bridge itself?', 'she already knows what she is asking for'],
  ['br.howmany', 'Odell. How many got away?', 'low'],
  ['br.relief', "The storm took the relief's road as well. Three more days.", 'tired, no drama. She says it at once this time'],
]);
add('bram', 'The Bridge. At the bench, with some big drones he has told nobody about.', [
  ['br.saving', "I've been saving something. They're big and they're slow, and they don't like wind. I need forty seconds.", 'casual, a little proud'],
  ['br.isready', "They're ready.", 'relieved, short'],
  ['br.ready1', "First one's on the rail. It answers late, so think ahead.", 'unhurried, exact'],
  ['br.ready2', "Next one's up. Mind the left motor.", 'dry'],
  ['br.ready3', 'Another big one, ready when you are.', 'dry'],
  ['br.wide', "That was wide. I don't have many of those.", 'no blame, he only says how it is'],
  ['br.wide2', 'Not close enough. Slow down before you turn in.', 'patient'],
  ['br.wasted', 'Lost it on the way in. Next one takes a little time.', 'exhales'],
  ['br.nolight', 'No red light today. Even that one has the sense to stay in.', 'dry, rain on the roof over the bench', { ctx: 'He means Nightjar, the enemy pilot who has watched them all week.' }],
  ['br.lastbig', "That's the last one I have. Take your time.", 'quiet. He means it', { ctx: 'The last of the big drones. If it misses, the bridge stands.' }],
  ['br.house', 'That house up there, Odell. The white one.', 'careful. He knows the answer', { ctx: 'The bridge is down, and the rain has eased.' }],
  ['br.yours', "Isn't that yours?", 'gentle'],
]);
add('tully', 'The Bridge. The squad is in the trench a long way off.', [
  ['br.heard', 'We heard that from here. Was that you?', 'awe, tries to hide it'],
]);
add('odell', 'The Bridge. Too many got over, and it starts again from the checkpoint.', [['br.toomany', "That's too many. There's nobody left to stop.", 'flat, empty']]);

// ==== THE LAST BUS (story/lastbus.js) ====
add('marlow', 'The Last Bus. He has driven this line for thirty years. The bus is full of wounded, and he can only see to the next corner.', [
  ['lb.go', "I'll drive the streets you fly. Get well ahead of me and look.", 'an old man, calm because he has decided to be'],
  ['lb.drive', "I'll drive. You clear the road ahead of me.", 'an old man, calm because he has decided to be'],
  ['lb.fallen', "There's a house in the road. I have to back out.", 'dry, tired of this town'],
  ['lb.seen', "I see it on your picture. Not that way, then.", 'dry, tired of this town'],
  ['lb.held', "I'm stopping here. Tell me when they're gone.", 'level'],
  ['lb.low', "I don't fit under that. I never did.", 'dry'],
  ['lb.lost', "I can't see you. I'll wait here.", 'level'],
  ['lb.high', "You're over the roofs. I'll wait.", 'level'],
  ['lb.hit', "They're hitting us. Get me out of this street.", 'tight, still polite'],
  ['lb.square', "I'll stay behind the corner until you tell me.", 'low'],
  ['lb.across', "All right. I'm coming across.", 'breathes out'],
  ['lb.bar', "They've barred this one. I have to back out.", 'dry, tired of this town'],
  ['lb.shell', "That was close. I can't stand here.", 'tight, still polite'],
  ['lb.road', "Gate Road. Straight down and we're out.", 'hopes a little, and does not want to'],
  ['lb.fpvhit', "That hit us. We're still rolling.", 'short of breath'],
  ['lb.open', "It's open. Hold on to something.", 'loud, over the engine'],
  ['lb.out', "We're out.", 'quiet, does not believe it yet'],
  ['lb.last', "Thirty years on this line. That was the last bus.", 'slow, to himself'],
]);
// ==== BLOOD RUN ====
add('odell', 'Dead Water. A freighter in a storm at dusk. She watches it from the shore, with the wind in the microphone.', [
  ['dw.in', "That's her. They lost the bridge, so now it comes by sea.", 'cold, tired, the storm has gone on all day'],
  ['dw.low', "Drop into a trough and ride it in. Over the crests, her radar has you.", 'practical'],
  ['dw.seen', "They see you! Down, get down between them!", 'sharp, sudden'],
  ['dw.blind', "Radar's gone. That gun only sees ahead of it now.", 'short, satisfied'],
  ['dw.lanes', "So come from behind, between the containers. Two of them are loose. They go when she rolls.", 'exact, no hurry'],
  ['dw.gun', "Gun's gone. And they're closing the hatch.", 'satisfied, then not'],
  ['dw.hatch', "Down through it, before it shuts. The engine is all the way at the back.", 'fast'],
  ['dw.door', "That door slides with her. Same beat as everything else.", 'low, quick'],
  ['dw.stop', "She's stopped. They're going to the lifeboats. Let them.", 'quiet, relief'],
  ['dw.fast', "Fast boat on her side! They're running for the harbor with the best of it!", 'sudden, sharp'],
  ['dw.half', "Halfway to the wall.", 'tense'],
  ['dw.sunk', "That's all of it. None of it gets ashore.", 'breathes out'],
  ['dw.end', "Wind's going down, Magpie.", 'very quiet, almost to herself'],
]);
add('bram', 'Dead Water. Bram is alone in a small open boat in high waves, and shouts over the wind.', [
  ['dw.boat', "Last drone we have. Bring it home. I'm the light that keeps going under.", 'dry, out of breath, holding on with one hand'],
  ['dw.deck', "Come down when I come up!", 'shouts over the wind'],
  ['dw.home', "Got it. I've got it. Wet, but it's ours.", 'laughs, surprised that it worked'],
]);
add('odell', 'Blood Run. The drone carries blood through a ruined hospital.', [
  ['bd.in', "Two bags, four degrees. Ward, chimney, long wing.", 'quick, quiet, she has counted the seconds'],
  ['bd.line', "They've strung a wire. Fly over it and it takes the bag.", 'practical, no time to repeat it'],
  ['bd.out', "They see you out there! Get back inside!", 'sharp, sudden'],
  ['bd.down', "One left. Down through the floors, and don't stop. It's coming apart.", 'urgent, low'],
  ['bd.gun', "Gun in the porter's lodge. Put one through the slit.", 'hard, exact'],
  ['bd.edge', "That was the wall. There's a window round the north side, if you have the time.", 'flat, no blame'],
  ['bd.quiet', "He's quiet. Sabine, go. Go!", 'fast'],
  ['bd.ward', "Machine gun, up in the ward! Come at him from behind.", 'sudden, sharp'],
  ['bd.car', "Car between the wings! Out through the cellar door!", 'sudden, sharp'],
  ['bd.run', "One on foot with a charge, in the covered way. Catch him!", 'sudden, sharp'],
  ['bd.waits', "The red light. It let all of them go. It's waiting for you.", 'quiet, three short sentences, uneasy at the last', { ctx: 'The wounded are out. It sat on the chimney over them the whole time and did nothing.' }],
  ['bd.eye', "Something sat on that chimney the whole time. Not ours.", 'quiet, uneasy', { unused: true }],
]);
add('sabine', 'Blood Run. In the cellar under the hospital with the wounded.', [
  ['bd.got', "Upstairs has theirs. The other one's for me.", 'hoarse, short of breath, working while she talks'],
  ['bd.have', "Got it. It's cold. It's still cold.", 'relief that nearly breaks, then straight back to work'],
  ['bd.door', "That door won't take much more.", 'low, splinters in the background'],
  ['bd.out1', "We're out. Three stretchers. Keep them off us.", 'running, out of breath'],
  ['bd.safe', "That's all of them. All of them are out.", 'cannot quite believe it'],
]);
add('sabine', 'The Last Bus. She sits on the floor of the bus with the wounded.', [
  ['lb.eleven', 'Eleven on board, and none of them can walk.', 'quick, hands busy'],
  ['lb.lie', 'Everybody down on the floor. Down.', 'sharp, used to being obeyed'],
  ['lb.all', 'Eleven. I counted twice.', 'laughs a little, close to tears'],
  ['lb.most', "Not all of them. But most.", 'tired, soft'],
  ['lb.few', "There's a few of us left.", 'very quiet'],
]);
add('odell', 'The Last Bus. She sees the town from the trench in the north.', [
  ['lb.behind', 'Carrier on the north road. It comes in right behind you.', 'level, quick'],
  ['lb.rear', "Its front is armor. Hit it from the side, or from behind.", 'practical'],
  ['lb.another', "There's another one behind it.", 'flat'],
  ['lb.school', 'One of theirs is parked in School Lane. Not that way.', 'quick'],
  ['lb.row', "Launcher at the end of the row. The bus can't pass that bend.", 'quick, clear'],
  ['lb.rowclear', 'Launcher is gone. Bring them on.', 'short'],
  ['lb.tower', "Somebody's in the bell tower. He sees the whole square.", 'low'],
  ['lb.bell', "He hears you coming, unless the bell is ringing. Go around the back and wait for it.", 'thinking, exact'],
  ['lb.rings', "There's the bell. Now.", 'quick, low'],
  ['lb.quiet', "It's stopped. Get away from him.", 'quick'],
  ['lb.clear', "The tower's clear. Bring them over.", 'lets go of her breath'],
  ['lb.rope', "One of theirs is parked in Rope Walk. Take him another way.", 'quick'],
  ['lb.mortar', "Mortars. If he stands still, they find him.", 'quick, clear'],
  ['lb.two', "Two launchers by the market. One for each way through.", 'practical'],
  ['lb.roof', "The market hall has a roof. Shells can't reach him there.", 'thinking fast'],
  ['lb.pump', "Launcher by the pump. He covers Market Street.", 'quick, clear'],
  ['lb.pumpclear', "Market Street is open.", 'short'],
  ['lb.hall', "Launcher behind the hall. He covers the way through it.", 'quick, clear'],
  ['lb.hallclear', "You can take him through the hall.", 'short'],
  ['lb.fpv1', "Enemy drone. It's going for the bus. Get in front of it.", 'sharp'],
  ['lb.fpv2', "Another drone, over the roofs.", 'sharp'],
  ['lb.t.back', "He's looking at the square. Go in from the back.", 'practical'],
  ['lb.g.first', "Truck with a gun, coming down the road at him. Stop it.", 'sharp, first shot of the evening'],
  ['lb.g.more', "Another gun truck, in front of him.", 'sharp'],
  ['lb.g.square', "Gun truck, coming from the square.", 'sharp'],
  ['lb.d.go', "They're sending drones at the bus. Hit them before they hit him.", 'sharp, every word counts'],
  ['lb.d.front', "One in front of him. Straight down the street.", 'sharp'],
  ['lb.d.back', "Behind the bus. It's coming down the street after him.", 'sharp, surprised'],
  ['lb.d.hall', "It's coming through the market hall. Low, under the roof.", 'sharp, surprised'],
  ['lb.d.pair', "Two at once. One in the street, one straight above him.", 'sharp, this is the worst of it'],
  ['lb.d.again', "They have one more. Down the street.", 'grim'],
  ['lb.d.hit', "That's how. There are more coming.", 'quick, pleased for a second'],
  ['lb.d.miss', "Missed it. Turn round, you're faster.", 'quick, no blame'],
  ['lb.d.clear', "The sky's empty. Go, go.", 'lets go of her breath'],
  ['lb.bait', "It wants you now. Take it around a corner.", 'quick, almost pleased'],
  ['lb.gate', "Carrier in the gate. The front is caged. Go in over it, turn, and hit its back.", 'exact, every word counts'],
  ['lb.one', "That's the last drone we have.", 'flat'],
  ['lb.dark', "That was the last light in Ostrey.", 'quiet, watches it from the trench'],
  ['lb.getout', "Bram, get Magpie out of there. It's coming.", 'sudden, pressed, but she does not shout. Last line of the mission', { ctx: 'The red light has turned away from the town and flies towards the farm, where Bram and the pilot are.' }],
  ['lb.coming', "Bram. It's coming to you.", 'sudden, low. Last line of the mission', { ctx: 'The red light has turned away from the town and flies towards the farm.', unused: true }],
]);

// ==== HIGH RISE (story/tower.js) ====
// Tully has carried the radio up the tower in Tarn. .t: what Tully says instead when Joss, Kemp or Sabine is dead.
add('tully', 'High Rise. On the twenty-fourth floor of an office tower, shot at from the floors around.', [
  ['hr.up', 'Twenty-four floors with a radio on my back. It works up here. But they came up behind us.', 'out of breath, still pleased with it'],
  ['hr.box', "Your drones are in the box beside me, Magpie. We can't lift our heads.", 'fast, low behind a desk'],
  ['hr.above.t', 'One right above us. He shoots down through the hole.', 'short'],
  ['hr.close', "That one went through my sleeve. Hurry up.", 'too loud, frightened'],
  ['hr.quiet', "It's quiet. Is it quiet? It's quiet.", 'does not trust it. Breathes out'],
  ['hr.window', "The windows are gone on this side. It's a long way down.", 'looks over the edge'],
  ['hr.leg1', 'That was one leg. The floor moved.', 'holds on to something'],
  ['hr.leg2', 'Two gone. My coffee just slid off the desk.', 'a joke that does not hold'],
  ['hr.leg3', "It's on one leg, Magpie. One.", 'very quiet'],
  ['hr.burns', "It's burning. We felt that one all the way up here.", 'laughs, cannot help it'],
  ['hr.stairs', "We're on our way down. Ninety-one metres of stairs.", 'running, echo in a stairwell'],
  ['hr.out', "We're out. Everybody's out. The whole house is talking behind us.", 'outside, running'],
  ['hr.left', "There's one drone left up there. Behind the stairs, on the twenty-fourth.", 'remembers it while he runs'],
  ['hr.two', "I've got one more in my bag. Take it from here.", 'out of breath'],
  ['hr.carried', 'I carried it up twenty-four floors, Hollis.', 'flat. He is sitting on a kerb, covered in dust'],
]);
add('kemp', 'High Rise. Lies behind a desk with the others.', [
  ['hr.above', "One above us. He's shooting down through the hole in the ceiling.", 'slow, as if it were a leaking tap'],
]);
add('joss', 'High Rise. With the squad this time.', [
]);
add('sabine', 'High Rise. The stairs, on the way down.', [
  ['hr.count', "Everybody's walking. Keep it that way.", 'brisk, counting them'],
]);
add('odell', 'High Rise. She sees the square and the tower from the observer drone.', [
  ['hr.legs', "It isn't aiming at you. It's shooting the legs off the tower.", 'a surveyor who understands at once what that means'],
  ['hr.fast', "The guns on the street had time to turn. Come out of there with speed.", 'level'],
  ['hr.pair', "Two left on this side. One at the end of your floor, one up in the crane. They watch each other's backs.", 'fast, she sees both of them from outside'],
  ['hr.move', "The last one is across the street, in the house that never got finished. He keeps changing windows.", 'level, she has just found him'],
  ['hr.wait', 'He runs when he hears you. Be at the other window.', 'level'],
  ['hr.wire', "They're not finished. They've run a wire from the cellar of the tower to the market hall.", 'level, a little slower than usual'],
  ['hr.over', 'Too long over the roofs. Straight up, over, and straight down.', 'level'],
  ['hr.half', 'Thirty seconds.', 'nothing else'],
  ['hr.dead', 'The wire is dead. Get them out of there, Tully.', 'the first breath in a minute'],
  ['hr.truck', "Truck with a gun on it, coming along the square. It's going straight for them.", 'fast'],
  ['hr.stopped', "It's stopped. The square is empty.", 'level'],
  ['hr.gone', 'I had that one on every map I ever drew.', 'quiet. She surveyed this town'],
  ['hr.watching', "The red light's on the crane. It's been watching you the whole time.", 'low, does not like it', { ctx: 'A pause after the snipers. She speaks to the pilot.' }],
  ['hr.crane', "There's one sitting on the crane. It's been there the whole time.", 'low, does not like it', { ctx: 'An enemy drone with a red lamp. It has done nothing but look.', unused: true }],
  ['hr.empty', "The crane's empty.", 'quiet. Last line of the mission'],
]);
add('bram', 'High Rise. He sits in the loading deck under the market with a box of drones.', [
  ['hr.shaft', "Tank, back to the tower. The lifts are gone, take the shaft. It opens behind him.", 'dry, exact. Knows every shaft in town'],
  ['hr.edge', "They're on the stairs behind you. Over the edge. Now.", 'whispers, quick'],
  ['hr.caught', "That was the big lift. It comes down after you. Don't brake in there.", 'dry, a little pale'],
  ['hr.back', 'That was the front of him. In the back, I said.', 'dry'],
  ['hr.loop', "One way out of here, and that's up. Through the hole, over on your back, down through the next one.", 'low, echo. He says it like a street address'],
  ['hr.in', "You're in. Door at the back, left along the corridor, and right.", 'whispers, quick'],
  ['hr.goes', "That way's shut! Left! Go left!", 'for once he raises his voice'],
]);
add('hollis', 'High Rise. Command.', [
  ['hr.heard', 'Hollis here. The relief hears you, Tully. Keep that mast up.', 'level, relieved'],
  ['hr.end', 'The mast is gone. But they heard everything they needed to hear.', 'quiet'],
  ['hr.know', 'I know. Now carry yourself home.', 'warm, short. Last line of the mission'],
]);
// ==== 5. BLIND THEM ====
add('odell', 'Blind Them. Day, high sun. She stands in the farmyard and looks up. Enemy aircraft are looking for her.', [
  ['bt.three', "That's us down there. You, me and Bram. Keep it that way.", 'dry, warm underneath', { ctx: 'The drone flies over the farm where the three of them are.' }],
  ['bt.farm', "That's us down there. Two people and a pickup. Keep it that way.", 'dry, warm underneath. She is one of the two', { ctx: 'The drone flies over the farm where Odell and Bram stand.', unused: true }],
  ['bt.look', "Look up. North, over the trees. A dot that doesn't move.", 'low, calm. She has been watching it for a while'],
  ['bt.blind', "It sees what's in front of it. Not what's under it. Not what's in the sun.", 'practical, unhurried. This is how it is done'],
  ['bt.duel', "It's seen you, and it won't give up its place. Stay on it.", 'quick, level', { ctx: 'The small observer drone has noticed the player. It does not run, it dodges.' }],
  ['bt.tire.1', "Close. It's getting tired.", 'quick, she can hear it'],
  ['bt.tire.2', "It's shaking. Go again.", 'quick, an order'],
  ['bt.quits', "It's had enough. It's going home. Run it down.", 'quick, an order', { ctx: 'The observer drone has little battery left and flies for home, slowly.' }],
  ['bt.slips', "It got home. It'll be back. Stay up there.", 'level, not surprised'],
  ['bt.return', 'There it is again. Other side this time.', 'low, watching it'],
  ['bt.wing.slips', "It got away. It'll come round again.", 'level, not surprised'],
  ['bt.wing.back', "It's back. From the west again.", 'short, reads it off'],
  ['bt.runs.1', "It's seen you. It's running.", 'quick, level'],
  ['bt.runs.2', "It's seen you again.", 'quick, dry'],
  ['bt.near.1', 'You touched the air around it.', 'dry, a held breath behind it'],
  ['bt.near.2', 'Close. Go again.', 'quick, level'],
  ['bt.lost.1', "It's still up there. Next one's yours.", 'level'],
  ['bt.lost.2', 'Again. Higher this time.', 'level'],
  ['bt.eye.down', "It's coming down. All of it.", 'quiet, satisfied'],
  ['bt.wing.see', 'Wings. From the west. Small, and fast.', 'short, reads it off'],
  ['bt.turns.1', "It's turning for home. Cut the corner.", 'quick, an order'],
  ['bt.turns.2', 'Same turn as last time. Be there first.', 'quick, dry'],
  ['bt.wing.off', "It's lost a wing. It's done.", 'quiet, satisfied'],
  ['bt.wing.down', "That's the plane. It's done.", 'quiet, satisfied'],
  ['bt.esc.see', "Another one. This one brought a friend.", 'dry, tired of them'],
  ['bt.esc.on.1', "The hunter's coming for you.", 'quick, level'],
  ['bt.esc.on.2', "It's on you again.", 'quick, dry'],
  ['bt.esc.shut.1', "It's in your way. Turn off, and it'll follow you.", 'quick, she has just worked it out', { ctx: 'The hunter drone has put itself between the drone and the plane.' }],
  ['bt.esc.shut.2', "It's in your way again.", 'quick, dry'],
  ['bt.esc.back', "It's going back to its plane. Go now.", 'quick, an order', { ctx: 'The hunter drone has turned round. The plane has no guard for a few seconds.' }],
  ['bt.esc.gone', "Its guard is in pieces. The plane's alone.", 'level, pleased'],
  ['bt.esc.new', "They've sent up another hunter.", 'flat, expected it'],
  ['bt.esc.down', "That's two. They'll send something bigger.", 'level, already looking north'],
  ['bt.big.see', "There. High. That's not a toy.", 'low, watching it'],
  ['bt.big.engine', "Engine's dead. It's gliding. Finish it.", 'quick, level'],
  ['bt.big.wing', "It felt that, but it's still flying. You want the engine.", 'level'],
  ['bt.big.slid', 'It slid off. Come up from below.', 'quick, level', { ctx: 'The drone hit the engine from right behind, and the charge glanced off.' }],
  ['bt.big.rush', 'It heard you coming. Slower.', 'quick, level', { ctx: 'The big plane throws itself to the side because the drone came too fast.' }],
  ['bt.big.wash', "You're in its wind. Come from below.", 'quick', { ctx: 'The air from the propeller throws the drone about.' }],
  ['bt.big.down', "That's it. That was the last of their eyes.", 'quiet, lets go of a breath'],
  ['bt.sh.1', "That was for us. They're walking them in.", 'level, does not raise her voice', { ctx: 'The first shell lands two hundred meters from the farm.' }],
  ['bt.sh.2', 'A hundred meters.', 'flat, counts'],
  ['bt.sh.3', 'Fifty. Bram, get down.', 'quick, not loud'],
  ['bt.end.2', "I don't hear anything.", 'tired, honest'],
  ['bt.end.4', "Wind's turning.", 'looks north, quiet'],
  ['bt.end.6', "Then that's when they'll move. All of them.", 'low, she has seen it before', { ctx: 'She means the enemy vehicles, which will use the storm as cover. The next mission is The Bridge.' }],
  ['bt.cable', "First the mast, then the cable. That's how it found her.", 'slow, she sees it while she says it', { ctx: 'The red light has just gone round the mast, down along the cable, and left. Bram: It went once round my mast. Then it left.' }],
  ['bt.where', 'It wanted to know where your picture lands.', 'level, she has understood it', { unused: true }],
  ['bt.closer', 'Every lap is closer to us.', 'level, does not like it'],
  ['bt.again.found', "We've moved everything ten meters. They'll look again.", 'dry, out of breath'],
  ['bt.again.away', "There's another one up already. Don't let it see you coming.", 'level'],
]);
add('bram', 'Blind Them. He sits by a screen in the farmyard, with batteries on the charger.', [
  ['bt.picture', "That's their picture, bottom left. They don't even scramble it.", 'dry, a little offended by the poor work', { ctx: "The enemy camera's video is shown in the corner of the screen." }],
  ['bt.camera', 'I tilted your camera up. Lean on it, or all you see is sky.', 'dry, practical', { ctx: 'The drone has to lean far forward to go fast.' }],
  ['bt.esc.how', "The small one goes round it. It can't be on both sides at once.", 'a mechanic explaining a machine'],
  ['bt.big.how', "The engine's in the back. Take that first. Come up from below, and slowly.", 'practical, quicker than usual'],
  ['bt.end.1', 'Listen.', 'whispers almost'],
  ['bt.end.3', "No. That's what I mean.", 'warm, dry', { ctx: 'No more shells are falling. It is quiet for the first time that day.' }],
  ['bt.end.5', "That's not wind. That's weather. Nothing flies in that.", 'dry, a little worried'],
  ['bt.mast', 'It went once round my mast. Then it left.', 'low, slower than usual'],
  ['bt.road', "That's the road up to us.", 'low'],
  ['bt.roof', "That's our roof. I can see our roof.", 'low, quicker than he usually talks'],
  ['bt.hears', 'It hears your video. When you get close, it turns.', 'matter of fact, a mechanic explaining a machine'],
]);

// ==== THE LONG WIRE (story/wire.js) ====
add('odell', 'The Long Wire. Day. An enemy jammer has taken every radio and every drone on the line.', [
  ['lw.fall', "They're falling, Magpie. Every drone we have. All at once.", 'low, she has never seen it before', { ctx: 'The first line of the mission. The enemy has switched on a jammer.' }],
  ['lw.where', "The truck with the mast. Line up early. Close in, you won't see a thing.", 'level, this is how it is done'],
  ['lw.hold', "Don't touch anything.", 'almost a whisper', { ctx: 'The picture is gone and the drone is still flying at the truck.' }],
  ['lw.miss.1', 'It went past. Same again, straighter.', 'level'],
  ['lw.miss.2', "Faster. It has to carry you the last of the way.", 'level'],
  ['lw.two', "That's one. There's another, to the right. It just woke up.", 'level, no time to be pleased'],
  ['lw.frame', "There's a timber frame in front of it. Straight through that, and you're lined up.", 'precise, like aiming a rifle for somebody'],
  ['lw.hit', "That's both. But I still hear... Magpie? Mag...", 'pleased, then puzzled, and cut off in the middle of the word', { ctx: 'A third, far stronger jammer is switched on and takes the radio.' }],
  ['lw.back', 'I hear you, Tully. I hear everybody.', 'lets go of a breath she has held for an hour'],
]);
add('bram', 'The Long Wire. The radio is dead, so he is the only voice. He crouches beside the pilot with a reel of optical fiber.', [
  ['lw.dead', "Radio's dead from here to the river. So we do it my way.", 'dry. He has waited years for this'],
  ['lw.glass', "Glass, thin as a hair. You can't jam a wire.", 'proud, tries to hide it'],
  ['lw.rule', "It lies where you've flown.", 'a mechanic explaining a machine. The drone has not taken off yet'],
  ['lw.turn', 'Every corner strains it. One full turn and it snaps.', 'the same, a little quicker. The drone is in the air'],
  ['lw.gen', 'Generator behind the barn. It holds their gate shut.', 'practical'],
  ['lw.patrol', 'Two men by the barn. Let them walk past.', 'whispers'],
  ['lw.creak', "Hear that? Too many corners. Go back the way you came.", 'quick, low'],
  ['lw.broke.1', "That was the glass. I've got another reel.", 'dry'],
  ['lw.broke.2', 'Snapped. Fewer corners.', 'dry, short'],
  ['lw.open', "No power, no lock. The gate's open.", 'satisfied'],
  ['lw.in', "Barn, gate, front door, stairs. It's one line all the way up. Don't stop.", 'whispers, like a street address'],
  ['lw.up', "There's a man upstairs. He can hear you.", 'whispers, quick'],
  ['lw.track', "They've found the old glass. They're following it to me.", 'very quiet. He can see them'],
  ['lw.near', 'I can hear their boots.', 'whispers, and then he does not breathe'],
  ['lw.again', "New reel, new spot. They'll find the glass again. Go.", 'quick, low'],
  ['lw.small', "That's the small one. The big one's in the trees out back.", 'dry, a little out of breath'],
  ['lw.red', "There's a red light up there. That's not ours.", 'low, slower', { unused: true }],
  ['lw.yours', "That's Nightjar. He followed her cable. Now he's got yours.", 'low, a warning, eyes on the sky', { ctx: 'The drone hangs on a glass fiber, and the red light has found it.' }],
  ['lw.ram', 'Fly straight into it. One of ours for one of theirs.', 'low and sure, an order he has thought through', { ctx: "Said right after \"Now he's got yours.\" The red drone cuts fibers, and the only thing to do is to ram it." }],
  ['lw.nightjar', "I know that whine. Nightjar. He doesn't shoot. He cuts.", 'low, with a kind of respect', { unused: true }],
  ['lw.dive.1', "He's going for the fiber!", 'quick'],
  ['lw.dive.2', "He's coming down on it!", 'quick, louder'],
  ['lw.cut', 'He cut it. New reel. Keep him off the line.', 'angry, quiet'],
  ['lw.lead', "He's after you now. Take him through the trees.", 'quick, almost pleased', { unused: true }],
  ['lw.second', "He's got another one up. Of course he has.", 'dry', { unused: true }],
  ['lw.ram.hit', "That's one. There's another.", 'short, pleased for one second, then eyes up again', { ctx: 'The player has rammed the first of the red drones.' }],
  ['lw.out', 'No whine. No light. He went home.', 'listens, then lets go'],
  ['lw.smoke', "They've lit smoke in the trees. You won't see your own nose.", 'low, he had not counted on that'],
  ['lw.thread', 'I lost one in there this morning. The glass still lies where it flew. Follow it.', 'slow, he gets the idea while he says it'],
  ['lw.lift', "It's lifting. Now you see them, and they see you.", 'relief, then not'],
  ['lw.big', "Now the big one. Straight through the trees, and don't go round any.", 'back to work'],
  ['lw.listen', 'Listen.', 'whispers'],
  ['lw.end', "Look at that. Not one wire between them.", 'warm, dry. Last line of the mission'],
]);
add('tully', 'The Long Wire. The jammer has just died, and the radio works again.', [['lw.any', "...anybody? This is Tully. Can anybody hear me?", 'hoarse, he has said it a hundred times']]);
add('hollis', 'The Long Wire. Command, the moment the radio is back.', [['lw.all', 'All stations. The air is ours again. Everything that can fly, up. Now.', 'level, and then the last word harder']]);

// ==== THE TRAIN (story/train.js) ====
add('odell', 'The Train. Dusk. An armoured train at 60 km/h, seen from her own drone high up. She reads it off, and then she sees something she did not want to see.', [
  ['tn.there', "There she is, Magpie. On the viaduct.", 'quiet, almost admiring', { ctx: 'The first line of the mission.' }],
  ['tn.below', "Stay below the rails. Those guns can't look down.", 'level, this keeps you alive'],
  ['tn.open', "One wagon is open at both ends. Go through it and show me the load.", 'as if it were an ordinary thing to ask'],
  ['tn.door', "The front door is loose. It swings. Be there when it's open.", 'dry, precise'],
  ['tn.behind', "Come in from behind, over the bare wagon. Faster than the train, but not much.", 'patient, a teacher'],
  ['tn.woods', "The woods are close. I lose her in there.", 'quicker'],
  ['tn.shells', "Shells. Both sides, floor to roof.", 'reads it off'],
  ['tn.trench', "Those are for the trench. For tomorrow.", 'slower. She has done the sum'],
  ['tn.radio', "The man on the crates has a radio. He's calling the station. Stop him.", 'quick, very clear'],
  ['tn.boards', "The next wagon. The one with the boards. Something moved.", 'low, she leans closer'],
  ['tn.hands', "Those are hands.", 'almost nothing'],
  ['tn.two', "Two guns, and each one covers the other. Take them out.", 'back to work, harder than before'],
  ['tn.lattice', "Steel bridge ahead. They can't turn in there. Get behind one.", 'quick'],
  ['tn.gallery', "Gallery coming. Same thing. The left side is open.", 'quick, a little louder'],
  ['tn.trestle', "That's the high trestle. After that it's downhill.", 'tight'],
  ['tn.last', "This is the last of it. Now, Magpie.", 'the first time she hurries you'],
  ['tn.shield', "That's its shield. Get behind it.", 'short'],
  ['tn.under', "Too low. That was only the wagon.", 'short'],
  ['tn.one.front', "Front gun is gone. The rear one still sees you.", 'level, a small breath first'],
  ['tn.one.rear', "Rear gun is gone. Nobody can shoot at our people now.", 'level, a small breath first'],
  ['tn.both', "Both guns are gone.", 'lets go of the breath'],
  ['tn.f.radio', "He got through. They know we're here. Again.", 'no blame'],
  ['tn.f.load', "We need to know what's on it. Again.", 'no blame'],
  ['tn.f.guns', "She's over, with her teeth in. Again.", 'no blame'],
  ['tn.c.where', "The coupling in front of the boards. Not before the curve.", 'exact, she says it once'],
  ['tn.c.rear', "The guards are off. Our people roll alone now.", 'quiet, impressed', { ctx: 'He cut the rear coupling too, so the wagon with the guards is left behind.' }],
  ['tn.c.loose', "She's loose. She's rolling.", 'holds her breath'],
  ['tn.l.light', "Searchlight, on the other track. There's a gun under it.", 'low, quick'],
  ['tn.l.how', "It hears you move. Stop behind the tall wagons, then cross behind the light.", 'level, a teacher'],
  ['tn.l.seen.1', "It has you. Get behind a wagon.", 'sharp'],
  ['tn.l.seen.2', "You're in the light.", 'sharp'],
  ['tn.l.dead', "The light's out. They're blind.", 'quiet, satisfied'],
  ['tn.l.side', "The sides are armored. Hit it from above.", 'short'],
  ['tn.l.there', "That's the engine. You're there.", 'lets go of the breath'],
  ['tn.e.curve', "One curve before the station. Hit her there and she leaves the rails.", 'slower, it matters'],
  ['tn.e.slow', "She's burning, but she's still rolling. Once more, in the curve.", 'level, quick'],
  ['tn.e.wait', "Not here. In the curve.", 'short'],
  ['tn.e.armor', "That's only armor. The open door, on her left side.", 'short'],
  ['tn.e.now', "Here's the curve. Now.", 'the loudest she gets'],
  ['tn.end.2', "It's quiet over there. Nobody is loading anything.", 'slow. She listens'],
  ['tn.foryou', "It's not here for the train. It's looking for you.", 'almost a whisper, the second sentence slower. Last line of the mission', { ctx: 'A red light flies slowly along the burning wagons, stops, and turns towards us.' }],
  ['tn.counting', "It's counting them.", 'very quiet. Last line of the mission', { ctx: 'A red light flies slowly along the burning wagons.', unused: true }],
  ['tn.f.early', "It stopped below their post. Again, and wait for the curve.", 'no blame'],
  ['tn.f.late', "The points are behind us. Again.", 'no blame'],
  ['tn.f.ours', "That was our people's wagon. Again.", 'very quiet'],
  ['tn.f.dark', "She's out in the open. Again, from the dark.", 'no blame'],
  ['tn.f.station', "She's at the platform. Again.", 'no blame'],
]);
add('tully', 'The Train. He is lying by the points further down the line with three people.', [
  ['tn.ours', "Ours. They took them at the river today.", 'very quiet. He knows them'],
  ['tn.next', "I'm at the points. Give me that wagon and I'll take it off her.", 'low, certain'],
  ['tn.c.now', "Now. Cut it.", 'one breath, low'],
  ['tn.c.seven', "Seven. That's all of them.", 'he has counted twice'],
  ['tn.c.five', "Five. The guards got to the others first.", 'flat, he keeps it down'],
  ['tn.end.3', "We saw it from the woods. Every one of us.", 'low, warm'],
]);
add('bram', 'The Train. In the shed, with the picture from the drone on his screen. It is dark outside.', [
  ['tn.e.door', "She's running hot. They've left an engine room door open, on the left.", 'a mechanic who sees a mistake'],
  ['tn.tomorrow', 'No shells tomorrow, then.', 'dry, after a long silence', { ctx: 'The train has just left the rails, and its load has gone off. The shells were for our trench.' }],
  ['tn.end.1', "That was their Wednesday.", 'dry, after a long silence', { ctx: 'The train has just left the rails, and its load has gone off.', unused: true }],
]);
// ==== DEFAULT FOR ALL STORIES ====
add('bram', 'The pilot is out of drones and goes back to a checkpoint.', [['any.empty', "That's all of them. I'll fetch more.", 'unhurried']]);

// ==== THE OBSERVER, IN EVERY MISSION ====
// a hit is an opener and what it took: "Good hit." "Three down."
many('odell', 'A hit. What it took comes right after.', 'hit', 'level, satisfied, never excited. End open, the next words follow at once', ['Good hit.', 'Hit confirmed.', 'On target.', 'Confirmed.', "That's a hit.", 'Good effect.', 'Clean hit.', 'Yes. Hit.']);
many('odell', 'Three or more soldiers in one hit.', 'group', 'level, a shade of surprise', ['Right in the middle of them.', 'You caught them all together.', "That's the whole group.", 'They were standing too close.']);
many('odell', 'A hit inside a building.', 'room', 'level', ['Inside the building.', 'You got the room.', 'That was the right room.', 'In through the opening. Good.']);
many('odell', 'One soldier hit.', 'down.one', 'level, no pleasure in it', ['One down.', 'One man down.', 'One less.', "He's down.", 'That was one.']);
add('odell', 'How many were hit. Also used after a salvo or a swarm.', [2, 3, 4, 5, 6, 7, 8].map((n) => ['down.n' + n, Word(n) + ' down.', 'counts, level']));
add('odell', 'How many were hit.', [['down.all', 'More than eight down.', 'level, counts again to be sure']]);
const VEH = {
  truck: ["Supply truck's out.", "Truck's burning.", "That truck's going nowhere.", 'Supply truck, stopped.', 'They can cross that load off.'],
  lorry: ["Troop truck's out.", "Troop truck's burning.", 'Troop truck, stopped.', 'They walk from here.', "That truck's finished."],
  moto: ["The bike's down.", "He's off the bike.", 'Motorcycle, stopped.', "That's the motorcycle."],
  uaz: ["Jeep's out.", "Jeep's burning.", 'Jeep, stopped.', "That's the jeep.", 'The jeep is scrap.'],
  tank: ["Tank's out.", "Tank's burning.", 'Tank, stopped. For good.', "That's the tank.", 'No more from the tank.'],
  ifv: ["Carrier's out.", "Carrier's burning.", 'Carrier, stopped.', "That's the carrier.", "The carrier's done."],
  jammer: ["Jammer's gone.", "Jammer's off the air.", 'That was the jammer. Your picture should clear up.'],
  gun: ["Field gun's out.", "Gun's destroyed.", "That gun's finished."],
  nest: ["Machine gun's out.", "The nest's gone quiet.", "That's the machine gun.", 'Machine gun, silenced.', 'Nobody on that gun anymore.'],
  mortar: ["Mortar's out.", "Mortar's gone.", 'No more from that mortar.'],
  crates: ["The ammo dump's going up.", 'Ammo dump. Gone.', 'That was their ammunition. Listen to it.'],
};
for (const [k, l] of Object.entries(VEH)) many('odell', 'A vehicle or a weapon destroyed. Often right after "Good hit."', 'veh.' + k, 'level, satisfied', l);
add('odell', 'After a salvo or a swarm: vehicles taken.', [['veh.n1', 'One vehicle.', 'counts, level'], ['veh.n2', 'Two vehicles.', 'counts, level'], ['veh.n3', 'Three vehicles.', 'counts, level'], ['veh.n4', 'Four vehicles, maybe more.', 'counts, level']]);
many('odell', 'A vehicle was hit but still works.', 'hurt.front', 'level, corrects without making a point of it', ["Hit on the front. That's the thick end.", 'Front plate took it. It needs one more.', "You hit the nose. It's still running."]);
many('odell', 'A vehicle was hit but still works.', 'hurt.side', 'level', ["Hit in the side. It's hurt, not out.", 'Side hit. It needs one more.', "In the side. It's still moving."]);
many('odell', 'A vehicle was hit but still works.', 'hurt.rear', 'level', ['Hit in the rear. It needs one more.', "Good spot, right behind. It's not out yet."]);
many('odell', 'A vehicle was hit but still works.', 'hurt.top', 'level', ['Hit on top. It needs one more.', "From above. That hurt it. It's not out."]);
many('odell', 'A miss. How far off comes right after.', 'miss', 'level, no reproach. End open, the next words follow at once', ['Miss.', 'No hit.', "That's a miss.", 'Missed it.', 'Not that one.', 'Close, but no.']);
for (const [k, t] of [['left', 'left'], ['right', 'right'], ['long', 'long'], ['short', 'short']])
  add('odell', 'How far the drone was from the target, seen the way it flew. Right after "Miss."', [1, 2, 3, 5, 10, 20].map((n) => [`off.${k}.m${n}`, `${Word(n)} meter${n > 1 ? 's' : ''} ${t}.`, 'a surveyor reading off a number']));
many('odell', 'A miss with nobody near.', 'far', 'level', ['Miss. Nobody near it.', 'No hit. There was nobody there.', 'You hit the ground. Just the ground.', 'Nothing there.', 'Miss. That spot was empty.']);
many('odell', 'The drone went off against a wall, with a soldier on the other side.', 'wall', 'level', ['Miss. The wall took it.', 'No hit. There was a wall in between.', 'Wrong side of the wall.', "He's behind that wall. Go in."]);
many('odell', 'The pilot has hit his own side.', 'own', 'sharp and quiet. The only time she is hard', ['Stop. Those were ours.', 'You hit our own people.']);
// 4: there is a recording of own.3, and it says blue
add('odell', 'The pilot has hit his own side.', [['own.4', 'Those were ours. Look for the green bands.', 'sharp and quiet. The only time she is hard']]);
many('odell', 'The drone was shot down.', 'shot', 'level, a fact', ['Drone down. They shot it.', 'We lost that one. Ground fire.', 'Shot down.', 'They got it.', 'That one took a round.']);
many('odell', 'The drone hit a tree.', 'tree', 'level, dry', ['It found a tree.', 'Tree.', "It's in the branches.", 'That was a tree.', 'Drone down. In the trees.']);
many('odell', 'The drone crashed.', 'crash', 'level', ['Drone down.', "It's in the ground.", 'Crashed.', 'That one hit the ground.', 'We lost that one.']);
many('odell', 'The radio link to the drone is gone.', 'link', 'level', ['Link lost.', "We've lost contact with it.", 'Out of range. Link lost.']);
add('odell', 'The first time in a mission that the drone flies into the zone of a jammer.', [['jam.first', "You're being jammed. It's on your map. Go around, get behind something, or take it out.", 'quick, clear. This must be understood the first time']]);
many('odell', 'The drone ran out of battery.', 'batt', 'level', ['Battery empty.', "That battery's dead.", 'Out of battery.']);
many('hollis', 'The pilot gives up this drone and asks for a new one.', 'reset', 'short', ['Understood. New drone.', 'Copy. New drone.', 'Fine. Take another.']);
many('odell', 'The next drone is already flying. Comes right after "Drone down."', 'next', 'level, moves on', ['Next one is in the air.', 'Next one is on its way in.', 'New drone in the air.', 'Next one is yours.', 'Another one coming up.']);
add('odell', 'The search drone is in the air and shows where the enemy is on the map.', [['uav.up', "Search drone is up. It marks them on your map every few seconds.", 'calm, practical']]);
add('odell', 'The first time in the campaign that her search drone finds somebody and marks him in the picture.', [['uav.pulse', "I'm sweeping the ground for you. Red is where they stood when I saw them.", 'calm, practical. The last part matters: they may have moved']]);

// ==== SUPPORT ====
add('hollis', 'Support that the pilot has earned and calls in.', [
  ['sup.watch', 'Eyes on. You have them for twenty seconds.', 'brisk'],
  ['sup.swarm', 'Three drones following you in.', 'brisk'],
  ['sup.arty', 'Rounds on the way. Five seconds.', 'brisk'],
]);
add('hollis', 'The pilot calls for support and cannot have it.', [
  ['no.watch', 'You already have eyes on.', 'short'],
  ['no.swarm', 'The swarm is already out.', 'short'],
  ['no.target', 'No targets near you.', 'short'],
  ['no.close', "That's too close to our own. Move the mark.", 'firm'],
  ['no.wait', 'Rounds are already on the way. Wait.', 'short'],
]);
add('odell', 'What the support did. The number of soldiers and vehicles comes right after.', [
  ['done.arty', "Salvo's in.", 'level. End open'],
  ['done.swarm', "Swarm's spent.", 'level. End open'],
  ['done.none', 'No effect.', 'level'],
]);

// ==== GAPS ====
// The only way in, with everything around it covered. A mission may have a line of its own instead, see gaps.js.
add('odell', 'The pilot comes to an opening he has to fly through. Guns are laid on everything around it.', [
  ['gap.only.1', "They've got everything around it covered. Through the gap is the only way in.", 'calm, clear. This must be understood the first time'],
  ['gap.only.2', "Guns on both sides of it. Don't go around. Go through.", 'short, clear'],
]);
add('odell', 'The pilot went around the opening and was shot down at once.', [
  ['gap.missed.1', 'You went around. They were waiting for that.', 'dry, no blame'],
  ['gap.missed.2', 'Same guns, same place. Go through the gap.', 'dry, to the point'],
]);

// ==== THREATS AND DAMAGE ====
add('odell', 'Somebody is after the drone. She warns once in each mission.', [
  ['th.mg', 'Machine gun. Break off when the stream gets close.', 'quicker than usual, still calm'],
  ['th.burst', 'He lost you. Move before he finds you again.', 'quick'],
  ['th.shotgun', 'Shotgun ahead of you. Break when he raises it.', 'quick'],
  ['th.lock', 'Radar warning. Somebody is aiming a missile at you.', 'quick, clear'],
  ['th.missile', "Missile in the air. Wait until it's close, then break hard. Or get behind something.", 'quick, clear. This must be understood the first time'],
  ['th.hunter', "Hunter drone in the air. It's fast in a straight line, but it can't turn.", 'quick, clear'],
  ['th.team', 'Missile team moving up.', 'level'],
  ['th.ram', "It missed. Keep turning.", 'quick'],
]);
many('odell', 'A missile is fired at the drone, and the pilot knows what to do.', 'th.missile2', 'quick', ['Missile in the air.', 'Missile. Break.', 'Another missile.']);
add('odell', 'The missile is no danger anymore.', [
  ['th.mtree', 'The missile went into the trees.', 'level'],
  ['th.mwall', 'The missile hit the wall.', 'level'],
  ['th.mground', 'The missile hit the ground.', 'level'],
  ['th.mpast', 'It went past.', 'level, lets go'],
  ['th.mlost', 'The missile lost you.', 'level'],
]);
add('odell', 'The hunter drone is no danger anymore.', [
  ['th.htree', 'The hunter found a tree.', 'dry'],
  ['th.hcrash', 'The hunter crashed.', 'level'],
  ['th.hbrush', 'You brushed each other.', 'level'],
  ['th.hkill', "You hit the hunter. It's down.", 'level, impressed'],
  ['th.hhome', "The hunter's turning back. Out of battery.", 'level'],
  ['th.hgone', 'Hunter destroyed.', 'level'],
]);
add('bram', 'The drone took a round. He reads the damage off his screen.', [
  ['dmg.rr', "You're hit. Losing power, rear right.", 'busy, practical'],
  ['dmg.fr', "You're hit. Losing power, front right.", 'busy, practical'],
  ['dmg.rl', "You're hit. Losing power, rear left.", 'busy, practical'],
  ['dmg.fl', "You're hit. Losing power, front left.", 'busy, practical'],
]);
many('bram', 'The drone took a round.', 'dmg.video', 'busy, practical', ["You're hit. Video transmitter's damaged.", 'Hit. That was the video.']);
many('bram', 'The drone took a round.', 'dmg.batt', 'busy, practical', ["You're hit. Battery's losing voltage.", "Hit. Battery's leaking. Hurry."]);
many('bram', 'The drone took a round, and nothing important broke.', 'dmg.frame', 'dry', ["You're hit. Just the frame.", "Hit. Nothing you'll miss."]);

// ==== THE GRENADE DRONE ====
many('bram', 'The drone hovers over the pad and has been loaded again.', 'load', 'quick, finished with his hands', ['Four fresh grenades, new battery. Go.', 'Four new ones, full battery. Off you go.', 'Loaded. New battery. Go.', "That's four. Battery's full."]);
many('bram', 'Loaded again, and a damaged motor is changed.', 'load.fix', 'quick, a little proud', ['Four grenades, new battery, new motors. Go.', 'I changed the motors while you were here. Four grenades. Go.', "Motors, battery, grenades. Try not to bend it."]);
many('bram', 'The last grenade is gone.', 'load.empty', 'dry', ["That's the last grenade. Come home for more.", 'Rack is empty. Come home.', "You're out. Come and get four more."]);
add('bram', 'The pilot tries to drop a grenade over his own pad.', [['load.safe', 'Not over my pad, please.', 'very dry. The release is locked there']]);

// ==== THE FRONT LINE ====
// Each part of the front has its own voice, so a squad never says which one it is. w1 = west, step 1 (the crater field).
// Steps: 0 our trench, 1 the position in no man's land, 2 their trench, 3 the edge of the village (the same for all).
export const spot = (l, d) => (d > 2 ? 'v3' : LANES[l].id[0] + Math.max(0, d));
export const LANEVOICE = LANES.map((L) => L.id);
const at = (l, d) => place(l, Math.max(0, d)),
  D = { fast: 'over noise, short of breath', call: 'calls for help, clear, over noise', calm: 'relief, noise behind', news: 'level, clear', cmd: 'low, brisk' };
const KINDS = { tank: ['Tank', 'tank'], ifv: ['Armored carrier', 'carrier'] },
  GUNS = { mortarpit: 'mortar', gun: 'field gun' };
LANES.forEach((L, l) => {
  const me = L.id,
    side = `The Front Line. A squad in the ${L.adj} calls.`;
  for (const d of [0, 1, 2]) {
    const P = at(l, d),
      k = spot(l, d);
    add(me, side + ' A machine gun has stopped them.', [
      [`fr.mg.ask.a.${k}`, `Machine gun, dead ahead of ${P.the}. We're stuck. Take it out.`, D.call],
      [`fr.mg.ask.b.${k}`, `We can't get past ${P.the}. One gun, and it's got all of us flat.`, D.call],
    ]);
    add('odell', 'The Front Line. A machine gun has stopped one of our squads.', [[`fr.mg.ask.c.${k}`, `Squad pinned in front of ${P.the}. Machine gun. Take it and they'll move.`, D.news]]);
  }
  for (const d of [0, 1, 2, 3]) add(me, side + ' The enemy attacks.', [[`fr.as.ask.b.${me}.${spot(l, d)}`, `They're coming for ${at(l, d).the}. Stop them in the open if you can.`, D.call]]);
  add(me, side, [
    [`fr.mg.ok.a.${me}`, "Gun's quiet. We're moving.", D.fast],
    [`fr.mg.ok.b.${me}`, 'That did it. On your feet, go.', 'to his own people, over noise'],
    [`fr.mg.no.a.${me}`, "Can't get past it. We're pulling back.", D.fast],
    [`fr.as.ok.a.${me}`, "That's stopped them. We're still here.", D.calm],
    [`fr.as.ok.b.${me}`, "They've had enough. So have we.", 'dry, exhausted'],
    [`fr.ar.no.${me}`, "It's shooting the place apart. We have to get out.", D.fast],
    [`fr.mo.ok.${me}`, "It's gone quiet here. Thanks.", D.calm],
    [`fr.mo.no.${me}`, "It's still landing on us. We've got wounded.", D.fast],
    [`fr.wo.ask.a.${me}`, `We're carrying a wounded man out from ${at(l, 1).the}. They're after us. Cover us.`, D.call],
  ]);
  for (const [t, [, n]] of Object.entries(KINDS))
    add(me, side + ' Armor.', [
      [`fr.ar.ask.b.${t}.${me}`, `We can hear tracks. Sounds like a ${n}. Hit it from behind, or from above.`, 'low, listening'],
      [`fr.ar.ok.b.${t}.${me}`, `The ${n}'s out of it. Thanks.`, D.calm],
    ]);
  for (const [t, n] of Object.entries(GUNS)) {
    add(me, side + ' Shells are landing on them.', [[`fr.mo.ask.a.${t}.${me}`, `Shells landing on us in the ${L.adj}. There's a ${n} behind their trench. Find it.`, D.call]]);
    add('hollis', 'The Front Line.', [[`fr.mo.ask.b.${t}.${me}`, `Their ${n} has the range of our people in the ${L.adj}. Search behind their trench.`, D.cmd]]);
  }
  add('sabine', 'The Front Line. Two men carry a stretcher back over open ground.', [[`fr.wo.ask.b.${me}`, `Stretcher coming back from ${at(l, 1).the}. Take whoever is shooting at the bearers.`, 'low, urgent, practical']]);
  for (const d of [1, 2, 3]) add(me, side, [[`fr.go.${me}.${spot(l, d)}`, `We're going for ${at(l, d).the}.`, 'decided, starts to run']]);
  for (const d of [0, 1, 2, 3]) add(me, side, [[`fr.took.a.${me}.${spot(l, d)}`, `We're in. ${cap(at(l, d).the)} is ours.`, 'out of breath, glad']]);
  for (const d of [1, 2, 3]) add(me, side, [[`fr.lost.a.${me}.${spot(l, d)}`, `We've lost ${at(l, d).the}. Falling back to ${at(l, d - 1).the}.`, D.fast]]);
  add('hollis', 'The Front Line.', [
    [`fr.lost.t.${me}`, `They're in ${at(l, 0).the}. Throw them out.`, 'low, hard'],
  ]);
});
// what is the same wherever it happens, and the places on their own: "Two squads in the open." "Heading for the roadblock."
const PLACES = [...[0, 1, 2].flatMap((l) => [0, 1, 2].map((d) => [spot(l, d), at(l, d).the])), ['v3', at(0, 3).the]];
for (const [k, the] of PLACES) {
  add('hollis', 'The Front Line. The enemy attacks.', [
    ['fr.as.ask.a.' + k, `Attack on ${the}. They're crossing open ground.`, D.cmd],
    ['fr.ar.ask.h.' + k, `It's going for ${the}. We're sending you up something heavier.`, D.cmd, { ctx: 'The Front Line. Right after "Tank, with infantry behind it." The next drone he gets is the big one.' }],
    ['fr.took.b.' + k, `We have ${the}. Hold it.`, D.cmd],
    ...(/0$/.test(k) ? [] : [['fr.lost.b.' + k, `We've lost ${the}.`, 'low, a fact']]),
  ]);
  add('odell', 'The Front Line. Right after what is coming: "Two squads in the open." or "Tank on the move."', [['fr.to.' + k, `Heading for ${the}.`, D.news]]);
}
add('odell', 'The Front Line.', [
  ...[1, 2, 3, 4].map((n) => ['fr.squads.n' + n, `${Word(n)} squad${n > 1 ? 's' : ''} in the open.`, 'counts, level. End open: where they are going comes right after']),
  ['fr.mg.ok.c', "Machine gun's gone. They're up and moving.", D.news],
  ['fr.mg.no.b', "They've turned back. The gun stopped them.", D.news],
  ['fr.as.ok.c', "They're pulling back. Good work.", D.news],
  ['fr.ar.ask.a.tank', 'Tank on the move.', 'level, clear. End open: where it is going comes right after'],
  ['fr.ar.ask.a.ifv', 'Armored carrier on the move.', 'level, clear. End open: where it is going comes right after'],
  ['fr.ar.ok.a.tank', "The tank's burning. Their infantry isn't so sure anymore.", D.news],
  ['fr.ar.ok.a.ifv', "The carrier's burning. Their infantry isn't so sure anymore.", D.news],
  ['fr.mo.seen.mortarpit', "There it is. The mortar's on your map.", 'level, pleased'],
  ['fr.mo.seen.gun', "There it is. The field gun's on your map.", 'level, pleased'],
  ['fr.mo.ok.b.mortarpit', "The mortar's destroyed.", D.news],
  ['fr.mo.ok.b.gun', "The field gun's destroyed.", D.news],
  ['fr.tr.ask.a', "Three supply trucks out of the village. They're on the main road. Stop them.", D.news],
  ['fr.jm.ask.b', "Tall mast behind their trench. That's a jammer. Go around it or get rid of it.", D.news],
  ['fr.jm.right', 'Guns on the left. Come in low from the right.', D.news, { ctx: 'The Front Line. Right after they have told him about the jammer.' }],
  ['fr.jm.left', 'Guns on the right. Come in low from the left.', D.news, { ctx: 'The Front Line. Right after they have told him about the jammer.' }],
  ['fr.jm.both', 'Guns in front of it. Come in low from either side.', D.news, { ctx: 'The Front Line. Right after they have told him about the jammer.' }],
  ['fr.jm.ok', "The air's clear again. You'll have a picture all the way in.", 'level, pleased'],
  ['fr.tr.ok.b', 'No trucks got through. Good.', D.news],
  ['fr.tr.no', 'The trucks got through. Expect another attack soon.', D.news],
]);
add('hollis', 'The Front Line.', [
  ['fr.ar.ask.t.tank', 'Tank, with infantry behind it.', D.cmd, { ctx: 'The Front Line. Where it is going comes right after.' }],
  ['fr.ar.ask.t.ifv', 'Carrier, with infantry behind it.', D.cmd, { ctx: 'The Front Line. Where it is going comes right after.' }],
  ['fr.tr.ask.b', 'Men and ammunition coming south on the main road. Take the trucks.', D.cmd],
  ['fr.jm.ask.a', "They've moved a jammer up behind their line. Everything near it flies blind. Take it out.", D.cmd],
  ['fr.jm.no', "The jammer's still on the air. We work around it.", D.cmd],
  ['fr.tr.ok.a', "The trucks are stopped. They'll feel that.", D.cmd],
  ['fr.ca.ask.a', "Our carrier's moving up the road. There's an anti-tank team waiting for it. Get to them first.", D.cmd],
  ['fr.ca.no', "Our carrier's hit. The crew got out.", 'low, relief in the second sentence'],
  ['fr.act.build', "We hold what we have. There's movement on the other side, so stay sharp.", D.cmd],
  ['fr.part.gun', 'That gun decides this one. Take it out, and our own squad can stop the rest.', D.cmd],
  ['fr.part.two', 'Armored carrier, full of men. Stop it before they get out. The ones on foot can wait.', D.cmd],
  ['fr.part.trucks', "They're gathering, and there are trucks behind them. Let the trucks through, and we'll have a tank to deal with.", D.cmd],
  ['fr.part.carrier', 'Our carrier is bringing men for the center. Clear the road for it, and the center will hold by itself.', D.cmd],
  ['fr.part.heavy', "Two tanks, one on each side. You get heavy drones until they're stopped.", D.cmd],
  ['fr.part.last', 'This is their last push, all along the line. Hit them while they gather.', 'low, clear. The last minutes'],
  ['fr.part.last.g', 'Their last push. The center can look after itself now, so watch the sides.', 'low, clear. The last minutes'],
  ['fr.ga.ok', 'That broke them up. Nobody is coming from there.', D.news],
  ['fr.ga.go', "They've spread out. Now it's one squad at a time.", D.cmd],
  ['fr.ar.out', "They're out of the carrier.", 'short, fast'],
  ['fr.ga.ask.west', "They're gathering in the west. One drone, before they spread out.", D.cmd],
  ['fr.pr.ask.west', 'A few men in the west, feeling their way forward. They can wait.', D.news],
  ['fr.ga.ask.center', "They're gathering in the center. One drone, before they spread out.", D.cmd],
  ['fr.pr.ask.center', 'A few men in the center, feeling their way forward. They can wait.', D.news],
  ['fr.ga.ask.east', "They're gathering in the east. One drone, before they spread out.", D.cmd],
  ['fr.pr.ask.east', 'A few men in the east, feeling their way forward. They can wait.', D.news],
  ['fr.act.breath', "They're regrouping. Catch your breath.", 'low, almost kind'],
]);
add('sabine', 'The Front Line. The stretcher.', [
  ['fr.wo.ok.a', "He's in. Thanks for the cover.", 'relief, short'],
  ['fr.wo.ok.b', "Stretcher's in the trench. They say thanks.", 'relief, short'],
  ['fr.wo.no', "The bearers didn't make it.", 'flat'],
]);
add('driver', 'The Front Line. Our armored carrier drives up the road.', [
  ['fr.ca.ask.b', "We're rolling. Somebody up ahead has a rocket with our name on it. Clear the road.", 'loud, engine noise, gallows humor'],
  ['fr.ca.ok', "Road's clear. We're coming up to support.", 'loud, engine noise'],
]);
// The old battle with three lanes is gone, and all of these with it. The Front Line says fr2. now
for (const id in LINES) if (id.startsWith('fr.')) LINES[id].unused = true;

// ==== HOW IT IS GOING ====
// Said when the state changes, see stake.js: press (worse), brk (about to fall), turn (a strike changed it), ease (safe again), win, lost.
const GO = {
  press: 'over noise, clipped. It has just got worse',
  brk: 'shouts over close fire, short of breath, few words. He thinks they may not make it',
  turn: 'surprised, breathes out, hope in it',
  ease: 'relief, tired, noise further off',
  win: 'relief, exhausted, almost laughs',
  lost: 'running, breaking up, gives the order he did not want to give',
};
const how = (by, where, o) => {
  for (const [k, l] of Object.entries(o)) many(by, `${where} ${{ press: 'It is getting worse.', brk: 'They are about to be overrun.', turn: 'The pilot has just hit those who pressed them hardest.', ease: 'The attack has let up.', win: 'The enemy turns back.', lost: 'They have to give the place up.' }[k]}`, `st.${by}.${k}`, GO[k], l);
};
how('hollis', 'Command, about the trench or the road.', {
  press: ["They're gaining on us. Every drone counts now.", "We're giving ground. Slow them down."],
  brk: ["We're about to lose this. Everything you have, now.", "It's close to breaking. Hit them now."],
  turn: ["They've stopped. That bought us a minute.", "That slowed them down. Use the time."],
  ease: ["That's better. We're holding.", "The line's steady again."],
  win: ["They're turning back. We held.", "It's over. They're going home."],
  lost: ["We've lost it. Everybody back.", 'They are through. Pull everybody back.'],
});

// ==== WHITEOUT (story/snow.js) ====
add('odell', 'Whiteout. Winter, three months later. The pilot flies in under the radar in a snow storm.', [
  ['sn.start', "Three months to find this place. It's right in front of you, and you won't see a thing.", 'low, dry. She has waited for this'],
  ['sn.low', 'Stay under five meters, or their radar has you. Follow the lamps.', 'exact'],
  ['sn.over', 'Too high. Get down!', 'sharp'],
  ['sn.radar', 'There. The dish. Between the two walls.', 'fast, clear'],
  ['sn.fence', "They're awake. Stay out of the lights, and kill the generator.", 'fast, level'],
  ['sn.light', "You're lit. Get out of it!", 'sharp'],
  ['sn.dark', 'Lights out. Every one of them.', 'one breath out'],
  ['sn.doors', "They're closing the hangar. The fuel truck, at the back. Go!", 'fast'],
  ['sn.works', "The long brick hall. That's where they build them. The batteries are at the far end.", 'fast, cold'],
  ['sn.rows', 'There are hundreds. All of them numbered.', 'quiet, does not like it'],
  ['sn.red', 'Hollis. Then whose light is that?', 'very quiet. Last line of the mission'],
]);
add('hollis', 'Whiteout. Command, behind the drones that follow.', [
  ['sn.time', 'The others are at the ridge. Twenty seconds.', 'level, urgent'],
  ['sn.blind', "Their radar's gone. The others are coming in behind you.", 'relieved, brief'],
  ['sn.burn', "That's every aircraft they had.", 'level'],
  ['sn.done', "It's gone. All of it. That was the last of them. Come home, Magpie.", 'warm, tired. She believes it'],
]);
