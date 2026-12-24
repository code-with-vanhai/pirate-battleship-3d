const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const read = path => readFileSync(join(__dirname, path), 'utf8');
const output = join(__dirname, 'index.html');
const html = read('index.html');
const block = /<!-- bundle:start -->[\s\S]*?<!-- bundle:end -->/;
if (!block.test(html)) throw new Error('Inline bundle markers not found');
const sources = ['rules.cjs', 'game.js'].map(path => read(path));
if (sources.some(source => /<\/script\b/i.test(source))) throw new Error('Inline sources may not contain a script end tag');
const built = html.replace(block, () => `<!-- bundle:start -->\n<script>\n${sources.join('\n')}</script>\n<!-- bundle:end -->`);
if (process.argv.includes('--check')) {
  if (html !== built) throw new Error('Run node build.cjs to update index.html');
} else if (html !== built) writeFileSync(output, built);
