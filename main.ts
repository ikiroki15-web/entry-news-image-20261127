// news-image-20261127 entry (Node 22, standard library only).
// The front page image lives beside this file as entry.png; the program
// streams it byte-for-byte to the output directory, so the run is fully
// deterministic and needs no network. It checks the PNG signature and
// the 1 MiB gate limit before it starts, and hashes the result after.
//
// Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs it with /output as the destination.

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 1024 * 1024;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const here = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(here, 'entry.png');
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const targetPath = join(outDir, 'entry.png');

const { size } = statSync(sourcePath);
if (size > MAX_BYTES) {
  throw new Error(`entry.png is ${size} bytes, over the 1 MiB gate limit`);
}

const head = createReadStream(sourcePath, { start: 0, end: 7 });
const magic = await new Promise((ok, bad) => {
  const chunks = [];
  head.on('data', (c) => chunks.push(c));
  head.on('end', () => ok(Buffer.concat(chunks)));
  head.on('error', bad);
});
if (!magic.equals(PNG_MAGIC)) {
  throw new Error('entry.png does not start with a PNG signature');
}

mkdirSync(outDir, { recursive: true });
await pipeline(
  createReadStream(sourcePath),
  createWriteStream(targetPath),
);

const written = statSync(targetPath).size;
const hash = createHash('sha256');
for await (const chunk of createReadStream(targetPath)) {
  hash.update(chunk);
}
if (written !== size) {
  throw new Error(`output is ${written} bytes, expected ${size}`);
}
console.log(`wrote ${targetPath} (${written} bytes, sha256 ${hash.digest('hex')})`);
