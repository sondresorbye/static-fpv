// Makes the program. node make.mjs                 only the folder app/, for `electron app`
//                    node make.mjs darwin arm64   and a package in out/ (also win32 x64, linux x64). Works from any of the three systems
// Unsigned: what is left to do is in README.md.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { TITLE, SLUG } from '../src/title.js';
const here = fileURLToPath(new URL('.', import.meta.url)),
  root = path.join(here, '..'),
  app = here + 'app/',
  [platform, arch] = process.argv.slice(2),
  version = JSON.parse(fs.readFileSync(root + '/package.json', 'utf8')).version,
  own = JSON.parse(fs.readFileSync(here + 'package.json', 'utf8'));
fs.rmSync(app, { recursive: true, force: true });
fs.mkdirSync(app);
execFileSync(process.execPath, ['build.mjs'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, OUT: app + 'page' } });
fs.renameSync(`${app}page/${SLUG}.html`, app + 'index.html');
fs.rmdirSync(app + 'page');
for (const f of ['main.cjs', 'preload.cjs', 'progress.cjs']) fs.copyFileSync(here + f, app + f);
fs.writeFileSync(app + 'package.json', JSON.stringify({ name: SLUG, productName: TITLE, version, main: 'main.cjs' }, null, 2));
console.log(`app/: ${TITLE} ${version}`);
if (platform) {
  const { packager } = await import('@electron/packager'),
    { flipFuses, FuseVersion, FuseV1Options: F } = await import('@electron/fuses');
  // the icon for each system is only a wrapping around the same png files
  const png = (n) => fs.readFileSync(`${here}icon/${n}.png`),
    u32 = (n) => (Buffer.from([n >>> 24, n >>> 16, n >>> 8, n])),
    part = (k, b) => Buffer.concat([Buffer.from(k), u32(b.length + 8), b]),
    icns = Buffer.concat([part('ic08', png(256)), part('ic09', png(512)), part('ic10', png(1024))]),
    head = Buffer.alloc(22),
    ico = png(256);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(ico.length, 14);
  head.writeUInt32LE(22, 18);
  fs.mkdirSync(here + 'out', { recursive: true });
  fs.writeFileSync(here + 'out/icon.icns', part('icns', icns));
  fs.writeFileSync(here + 'out/icon.ico', Buffer.concat([head, ico]));
  const [out] = await packager({
    dir: app,
    out: here + 'out',
    overwrite: true,
    platform,
    arch,
    asar: true,
    icon: here + 'out/icon',
    electronVersion: own.devDependencies.electron,
    appBundleId: 'com.example.static', // the owner chooses his own before the first signed version, and never changes it after
    appCategoryType: 'public.app-category.simulation-games',
    win32metadata: { ProductName: TITLE, FileDescription: TITLE, CompanyName: TITLE },
  });
  const exe = { darwin: `${TITLE}.app`, win32: `${TITLE}.exe`, linux: TITLE }[platform],
    bin = path.join(out, fs.existsSync(path.join(out, exe)) ? exe : SLUG);
  // what Electron can do and this program does not need is switched off in the file itself
  await flipFuses(bin, {
    version: FuseVersion.V1,
    resetAdHocDarwinSignature: platform === 'darwin' && process.platform === 'darwin',
    [F.RunAsNode]: false,
    [F.EnableNodeOptionsEnvironmentVariable]: false,
    [F.EnableNodeCliInspectArguments]: false,
    // needs a fingerprint that is only put in a Mac package on a Mac. Without it the program would not start
    [F.EnableEmbeddedAsarIntegrityValidation]: platform === 'win32' || (platform === 'darwin' && process.platform === 'darwin'),
    [F.OnlyLoadAppFromAsar]: true,
    [F.GrantFileProtocolExtraPrivileges]: false,
  });
  const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(path.join(d, e.name)) : e.isFile() ? fs.statSync(path.join(d, e.name)).size : 0), 0);
  if (platform === 'darwin' && process.platform !== 'darwin') console.log('Made without a Mac: it will not open before it is signed on one (npm run sign-here), see README.md');
  console.log(`${path.relative(here, out)}: ${(size(out) / 1e6).toFixed(0)} MB`);
}
