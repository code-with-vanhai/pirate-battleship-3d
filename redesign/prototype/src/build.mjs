// Inlines every source into ../index.html (single offline file). Run: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = dirname(fileURLToPath(import.meta.url)), read = f => readFileSync(join(dir, f), 'utf8');
const js = (process.env.JS ?? 'core.js,toon.js,sea.js,world.js,sky.js,light.js,rig.js,emblems.js,ships.js,board.js,fx.js,deck.js,stage.js,paint.js,app.js').split(',').map(read).join('\n');
const font = readFileSync(join(dir, 'haitac.woff2')).toString('base64');
const out = read(process.env.HTML ?? 'index.template.html')
  .replace('/*CSS*/', () => read('styles.css').replace('FONT_BASE64', font))
  .replace('/*THREE*/', () => read('three.min.js')).replace('/*RULES*/', () => read('rules.cjs')).replace('/*AUDIO*/', () => read('audio.js')).replace('/*APP*/', () => js);
if (/<\/script/i.test(js)) throw new Error('script end tag in sources');
const file = process.env.OUT ?? join(dir, '..', 'index.html'); writeFileSync(file, out); console.log(file, (Buffer.byteLength(out) / 1024).toFixed(0) + ' KB');
