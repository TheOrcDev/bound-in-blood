// Puts coded pictures into a WebM file. Only what a film without sound needs.
const number = (n, size) => { const b = Buffer.alloc(size); b.writeUIntBE(n, 0, size); return b; };
const element = (id, body) => {
  const data = Array.isArray(body) ? Buffer.concat(body) : body, head = Buffer.alloc(8);
  head.writeUInt32BE(0x01000000 + Math.floor(data.length / 2 ** 32), 0);      // sizes are always eight bytes long
  head.writeUInt32BE(data.length % 2 ** 32, 4);
  return Buffer.concat([Buffer.from(id, 'hex'), head, data]);
};
const float = (x) => { const b = Buffer.alloc(8); b.writeDoubleBE(x); return b; };

/** `pictures`: [{ at (milliseconds), key, data }], the first one a key picture. `long`: milliseconds. */
export function webm(pictures, { width, height, long, codec = 'V_VP8' }) {
  const clusters = [];
  let open = null;
  for (const p of pictures) {
    // A picture's time in its cluster has 16 bits.
    if (p.key || !open || p.at - open.at > 30000) { open = { at: p.at, blocks: [element('e7', number(p.at, 4))] }; clusters.push(open); }
    const head = Buffer.alloc(4);
    head[0] = 0x81;
    head.writeInt16BE(p.at - open.at, 1);
    head[3] = p.key ? 0x80 : 0;
    open.blocks.push(element('a3', [head, p.data]));
  }
  return Buffer.concat([
    element('1a45dfa3', [element('4286', number(1, 1)), element('42f7', number(1, 1)), element('42f2', number(4, 1)), element('42f3', number(8, 1)), element('4282', Buffer.from('webm')), element('4287', number(4, 1)), element('4285', number(2, 1))]),
    element('18538067', [
      element('1549a966', [element('2ad7b1', number(1000000, 3)), element('4489', float(long)), element('4d80', Buffer.from('orc')), element('5741', Buffer.from('orc'))]),
      element('1654ae6b', element('ae', [element('d7', number(1, 1)), element('73c5', number(1, 1)), element('83', number(1, 1)), element('86', Buffer.from(codec)), element('e0', [element('b0', number(width, 2)), element('ba', number(height, 2))])])),
      ...clusters.map((c) => element('1f43b675', c.blocks)),
    ]),
  ]);
}
