// The photographs first, then the film: what is modelled reads its shape from them.
import { photos } from './photo.js';
window.ready = photos.then(() => import('./shot.js')).then(() => window.ready);
