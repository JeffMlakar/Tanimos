/** Headless Chrome: HTML file -> PNG (screenshot) or PDF. */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const profile = path.join(os.tmpdir(), 'tanimos-chrome-profile');
const url = (p) => 'file:///' + path.resolve(p).replace(/\\/g, '/');
const base = ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--user-data-dir=' + profile, '--default-background-color=00000000'];
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** Chrome's launcher can return before the file is on disk: wait until it is there and complete. */
function run(args, outPath) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
    for (let attempt = 0; attempt < 3; attempt++) {
        try { execFileSync(CHROME, args, { stdio: 'ignore', timeout: 120000 }); } catch (e) { /* retried below */ }
        let last = -1;
        for (let i = 0; i < 150; i++) {
            const size = fs.existsSync(outPath) ? fs.statSync(outPath).size : -1;
            if (size > 0 && size === last) return;
            last = size;
            sleep(200);
        }
    }
    throw new Error('Chrome did not write ' + outPath);
}
export function png(htmlPath, outPath, w, h, scale = 1) {
    run([...base, `--window-size=${w},${h}`, `--force-device-scale-factor=${scale}`, '--screenshot=' + path.resolve(outPath), url(htmlPath)], outPath);
}
export function pdf(htmlPath, outPath) {
    run([...base, '--no-pdf-header-footer', '--print-to-pdf=' + path.resolve(outPath), url(htmlPath)], outPath);
}
