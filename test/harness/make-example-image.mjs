#!/usr/bin/env node
// Writes examples/docs/bild.png, the raster image of the example README (a
// small drawing, so the fixture needs no binary from elsewhere). Run from the
// repository root: node test/harness/make-example-image.mjs
import {writeFileSync} from 'node:fs';
import {deflateSync} from 'node:zlib';

const width = 480;
const height = 200;

const crcTable = Array.from({length: 256}, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

const rows = [];
for (let y = 0; y < height; y++) {
  const row = Buffer.alloc(1 + width * 3);
  for (let x = 0; x < width; x++) {
    // Sky gradient, a sun and a hill: recognisable in screenshots.
    let [r, g, b] = [35 + (y * 60) / height, 120 + (y * 80) / height, 200 + (y * 40) / height];
    if ((x - 380) ** 2 + (y - 60) ** 2 < 32 ** 2) [r, g, b] = [250, 200, 40];
    if (y > 140 + 30 * Math.sin(x / 70)) [r, g, b] = [46, 160, 67];
    row[1 + x * 3] = r;
    row[2 + x * 3] = g;
    row[3 + x * 3] = b;
  }
  rows.push(row);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header[8] = 8; // bit depth
header[9] = 2; // RGB

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(Buffer.concat(rows))),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(new URL('../../examples/docs/bild.png', import.meta.url), png);
console.log(`examples/docs/bild.png: ${png.length} bytes`);
