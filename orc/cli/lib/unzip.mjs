// Unpacks a .zip, because a bare Linux has tar and no unzip. Only what Chrome's own files need: no parts over 4 GB, no
// encryption. Links are refused.
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const inflate = promisify(zlib.inflateRaw);
/** `wanted(name)` gives the path below `to`, or null to leave a file out. */
export async function unzip(file, to, wanted = (n) => n) {
  const b = await fs.readFile(file);
  let end = b.length - 22;
  while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error('this is no zip file, or its end is missing');
  const count = b.readUInt16LE(end + 10);
  for (let n = 0, at = b.readUInt32LE(end + 16); n < count; n++) {
    if (b.readUInt32LE(at) !== 0x02014b50) throw new Error('the list of files is damaged');
    const how = b.readUInt16LE(at + 10), packed = b.readUInt32LE(at + 20), size = b.readUInt32LE(at + 24), long = b.readUInt16LE(at + 28), mode = b.readUInt32LE(at + 38) >>> 16, from = b.readUInt32LE(at + 42);
    const name = b.toString('utf8', at + 46, at + 46 + long), dest = name.endsWith('/') ? null : wanted(name);
    at += 46 + long + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
    if (dest === null) continue;
    const full = path.resolve(to, dest);
    if (!full.startsWith(path.resolve(to) + path.sep) || (mode >> 12 && mode >> 12 !== 8)) throw new Error(`${name} is no plain file inside the folder`);
    const begin = from + 30 + b.readUInt16LE(from + 26) + b.readUInt16LE(from + 28), body = b.subarray(begin, begin + packed);
    if (how !== 0 && how !== 8) throw new Error(`${name} is packed in a way nobody uses`);
    const bytes = how ? await inflate(body, { maxOutputLength: Math.max(1, size) }) : body;
    if (bytes.length !== size) throw new Error(`${name} is damaged`);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, bytes, { mode: mode & 0o777 || 0o644 });
  }
}
