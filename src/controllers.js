// Which controller is this? What is known about the ones people have, where it is known from, and what each needs.
// NONE of this is tried with a real one, except the RadioMaster Pocket with an earlier version of the game. `from` says what it rests on:
//   EdgeTX: radio/src/targets/common/arm/stm32/usbd_desc.c and usbd_hid_joystick.c in github.com/EdgeTX/edgetx: 1209:4f54, 24 buttons, X Y Z Rx Ry Rz
//           Slider Dial = channel 1 to 8. The name is "<radio> Joystick". Mass storage is 0483:5720, serial 0483:5740, and both have other ids than the joystick.
//   OpenTX: before 2.3.11 the joystick was ST's own 0483:5710, "FrSky Taranis Joystick", with the same channels (OpenTX manual, "Radio joystick").
//   BETAFPV: "is recognized as BETAFPV Joystick" (their manual). The ids and the order of the axes are not written down anywhere we found.
//   DJI:    2ca3:1020 is FPV Remote Controller 2, 2ca3:1021 is RC 3, which no browser shows as a gamepad (betaflight-app, pull request 5686). Chrome may
//           hand the first one out as a "standard" gamepad, with values that are off, so the guided setup measures it.
//   Gamepads: the "standard" layout of the W3C Gamepad specification.
// order: the axes are known (channel 1 to 4 = roll, pitch, throttle, yaw, as the radio is set from the factory). Without it: the guided setup.
const EDGE = [
  [/pocket/i, 'RadioMaster Pocket'],
  [/boxer/i, 'RadioMaster Boxer'],
  [/tx16/i, 'RadioMaster TX16S'],
  [/tx15/i, 'RadioMaster TX15'],
  [/zorro/i, 'RadioMaster Zorro'],
  [/tx12/i, 'RadioMaster TX12'],
  [/gx12/i, 'RadioMaster GX12'],
  [/mt12/i, 'RadioMaster MT12'],
  [/t[- ]?pro/i, 'Jumper T-Pro'],
  [/t[- ]?lite/i, 'Jumper T-Lite'],
  [/t20/i, 'Jumper T20'],
  [/t1[2-8]/i, 'Jumper T series'],
  [/jumper/i, 'Jumper radio'],
  [/tango/i, 'TBS Tango 2'],
  [/x9d|x9e|x7|x-?lite|x10|x12|taranis|horus|frsky/i, 'FrSky radio'],
  [/flysky|el18|nv14|pl18|nb4/i, 'FlySky radio'],
  [/radiomaster/i, 'RadioMaster radio'],
];
const hex = (n) => (n || 0).toString(16).padStart(4, '0');
// vendor and product from the id of Chrome "(... Vendor: 1209 Product: 4f54)" or of Firefox "1209-4f54-..."
export function ids(id) {
  const m = /vendor:\s*([0-9a-f]{4}).*product:\s*([0-9a-f]{4})/i.exec(id || '') || /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id || '');
  return m ? m[1].toLowerCase().padStart(4, '0') + ':' + m[2].toLowerCase().padStart(4, '0') : '';
}
const plain = (id) => (id || '').replace(/\s*\((direct USB|[^)]*(vendor:|STANDARD GAMEPAD)[^)]*)\)\s*$/i, '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').trim();
// kind: radio, pad (thumb sticks, the throttle springs back) or other. order: works at once
export function identify(id, std, hw) {
  const u = hw || ids(id),
    v = u.slice(0, 4),
    n = plain(id),
    edge = EDGE.find((e) => e[0].test(n));
  if (v === '2ca3' || /\bdji\b/i.test(n)) return { name: u === '2ca3:1020' ? 'DJI FPV Remote Controller 2' : 'DJI controller', kind: 'radio', order: false };
  if (/betafpv|literadio/i.test(n)) return { name: 'BETAFPV radio', kind: 'radio', order: false };
  if (u === '1209:4f54' || u === '0483:5710' || (edge && /joystick|radio|tx|opentx|edgetx/i.test(n)) || /edgetx|opentx/i.test(n)) return { name: edge ? edge[1] : 'EdgeTX radio', kind: 'radio', order: true };
  const pad = v === '045e' || /xbox|xinput|microsoft/i.test(n) ? 'Xbox controller' : v === '054c' || /dualsense|dualshock|playstation|sony/i.test(n) ? 'PlayStation controller' : '';
  if (pad || std) return { name: pad || n || 'Gamepad', kind: 'pad', order: !!std };
  return { name: n || 'Controller', kind: 'other', order: false };
}
// What the USB says when a radio is plugged in but is no joystick. Null: nothing is wrong with it
const AGAIN = 'Unplug it, plug it in again and choose USB Joystick (HID) on the radio.';
export function wrongMode(vendor, product) {
  const u = hex(vendor) + ':' + hex(product);
  if (u === '0483:5720') return 'The radio is in storage mode: the computer sees a memory card, not sticks. ' + AGAIN;
  if (u === '0483:5740') return 'The radio is in serial mode, the one for updates and settings. ' + AGAIN;
  if (u === '0483:df11') return 'The radio is in its update mode. Unplug it, turn it on in the normal way, and plug it in again.';
  if (u === '2ca3:1021') return 'This looks like a DJI RC 3. It does not show its sticks to a browser, so it cannot be used here.';
  if (vendor === 0x0483 && product !== 0x5710) return 'The radio is connected, but not as a joystick. ' + AGAIN;
  return null;
}
// Looks at the USB plug itself, which the Gamepad API cannot. Chrome shows a list and he picks: after that it is seen by itself each time.
export class Plug {
  constructor(tell) {
    this.tell = tell;
    this.bad = null; // what is wrong with the one that is plugged in
    const U = (this.usb = navigator.usb);
    if (!U) return;
    try {
      U.addEventListener('connect', (e) => this.look(e.device));
      U.addEventListener('disconnect', () => this.set(null));
      U.getDevices()
        .then((l) => l.forEach((d) => this.look(d)))
        .catch(() => {});
    } catch {}
  }
  set(s) {
    if (s === this.bad) return;
    this.bad = s;
    this.tell(s);
  }
  look(d) {
    this.set(wrongMode(d.vendorId, d.productId));
    return this.bad;
  }
  // needs a click. Gives a sentence for the screen, or nothing when it is told as this.bad
  async ask() {
    if (!this.usb) return 'This browser cannot look at the USB port. Use Chrome.';
    let d;
    try {
      d = await this.usb.requestDevice({ filters: [{ vendorId: 0x0483 }, { vendorId: 0x1209 }, { vendorId: 0x2ca3 }] });
    } catch {
      return 'Nothing was chosen. Was the list empty? Then the computer does not see the radio: try another cable, and the port that is not only for charging.';
    }
    return this.look(d) ? '' : 'The radio is in the right mode. Click on this page and move the sticks.';
  }
}
