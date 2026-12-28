// The name of the game. The only place it is written: build.mjs puts it in the page, and the file in dist/ is named after it.
export const TITLE = 'Frontline FPV';
export const SLUG = TITLE.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
