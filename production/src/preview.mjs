// node preview.mjs <html in build/print> <pages>  -> build/preview/<name>.png (96 dpi, pages stacked)
import path from 'node:path';
import { ROOT } from './lib.mjs';
import { png } from './shot.mjs';
const [name, pages = '1', scale = '1'] = process.argv.slice(2);
png(path.join(ROOT, 'build', name + '.html'), path.join(ROOT, 'build', 'preview', path.basename(name) + '.png'), 816, 1056 * Number(pages), Number(scale));
