'use strict';

/*
 * A small animated GIF writer for tools/make-readme-media.js, so the README's demo needs no extra
 * package. The page is monochrome, so frames have 256 shades of gray. After the first frame only
 * the rectangle that changed is stored, which keeps the file small.
 *
 *   encode([{ pixels: { data, width, height }, hold }]) -> Buffer   RGBA pixels, hold in ms
 */

/* One gray level per pixel (Rec. 709 luma). */
function toGray({ data, width, height }) {
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = Math.round(0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]);
  return gray;
}

/* GIF's LZW compression of 8-bit values, as data sub-blocks. */
function lzw(values) {
  const CLEAR = 256;
  const END = 257;
  const bytes = [];
  let [held, bits, size, next] = [0, 0, 9, END + 1];
  const write = (code) => {
    held |= code << bits;
    bits += size;
    for (; bits >= 8; bits -= 8) {
      bytes.push(held & 255);
      held >>>= 8;
    }
  };
  let table = new Map();
  write(CLEAR);
  let prefix = values[0];
  for (let i = 1; i < values.length; i++) {
    const key = (prefix << 8) | values[i];
    const known = table.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    write(prefix);
    if (next === 4096) {
      write(CLEAR);
      [table, next, size] = [new Map(), END + 1, 9];
    } else {
      if (next >= 1 << size) size++;
      table.set(key, next++);
    }
    prefix = values[i];
  }
  write(prefix);
  write(END);
  if (bits > 0) bytes.push(held & 255);
  const blocks = [Buffer.from([8])];
  for (let i = 0; i < bytes.length; i += 255) {
    const part = bytes.slice(i, i + 255);
    blocks.push(Buffer.from([part.length, ...part]));
  }
  return Buffer.concat([...blocks, Buffer.from([0])]);
}

/* The rectangle where two frames differ; one pixel when nothing does. */
function changed(now, before, width, height) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let i = 0; i < now.length; i++) {
    if (now[i] === before[i]) continue;
    const [x, y] = [i % width, Math.floor(i / width)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  }
  return right < 0 ? [0, 0, 1, 1] : [left, top, right - left + 1, bottom - top + 1];
}

function encode(frames) {
  const { width, height } = frames[0].pixels;
  const u16 = (n) => [n & 255, n >> 8];
  const grays = Array.from({ length: 256 }, (_, i) => [i, i, i]).flat();
  const parts = [Buffer.from('GIF89a'), Buffer.from([...u16(width), ...u16(height), 0xf7, 0, 0, ...grays]),
    Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0])]; // forever
  let before = null;
  for (const { pixels, hold } of frames) {
    const gray = toGray(pixels);
    const [x, y, w, h] = before ? changed(gray, before, width, height) : [0, 0, width, height];
    const part = new Uint8Array(w * h);
    for (let row = 0; row < h; row++) part.set(gray.subarray((y + row) * width + x, (y + row) * width + x + w), row * w);
    parts.push(Buffer.from([0x21, 0xf9, 4, 4, ...u16(Math.round(hold / 10)), 0, 0, 0x2c, ...u16(x), ...u16(y), ...u16(w), ...u16(h), 0]), lzw(part));
    before = gray;
  }
  return Buffer.concat([...parts, Buffer.from([0x3b])]);
}

module.exports = { encode };
