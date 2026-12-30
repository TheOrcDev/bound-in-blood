// A figure at rest as a plain model: the engine takes a file with bones from anywhere, works out where every corner stands,
// and hands that out (viewer/figure/game/card.blood). Here it becomes a .glb without bones that is measured and drawn like any
// other: two metres long, its front to -z, its feet on the ground. So nobody has to read such files a second time.
const LONG = 2, FLOAT = 5126, WHOLE = 5125;
/** What brings its front to -z. When its feet don't tell, it is taken to look to +z, as glTF has it and the kit takes it. */
const TURNS = { '-z': (x, z) => [x, z], '+x': (x, z) => [z, -x], '-x': (x, z) => [-z, x] };

/** { glb, scale, tall, feet, there }: `scale` is how many metres one unit of the file became. As an actor it stands in the same place when it is `tall`
 *  metres and its feet are at `feet`, x and z; `there` brings a place of the file there. Null when nothing of it has any size. */
export function atRest(raw, faces) {
  const b = Buffer.from(raw);
  let at = 0;
  const n = () => { at += 4; return b.readUInt32LE(at - 4); }, f = () => { at += 4; return b.readFloatLE(at - 4); }, some = (k, one) => Array.from({ length: k }, one), text = () => { const long = n(); at += long; return b.toString('utf8', at - long, at); };
  const meshes = some(n(), () => ({ name: text(), parts: some(n(), () => {
    const p = { material: n() - 1, painted: n(), second: n(), corners: n(), place: [], normal: [], uv: [], color: [], uv1: [] };
    for (let i = 0; i < p.corners; i++) { p.place.push(f(), f(), f()); p.normal.push(f(), f(), f()); p.uv.push(f(), f()); if (p.painted) p.color.push(f(), f(), f(), f()); if (p.second) p.uv1.push(f(), f()); }
    p.order = some(n(), n);
    return p;
  }) }));
  const use = () => { const texture = n() - 1, texCoord = n(); return texture < 0 ? null : { index: texture, texCoord }; };
  const materials = some(n(), () => ({ name: text(), color: some(4, f), glow: some(3, f), metal: f(), rough: f(), bumps: f(), closed: f(), shine: f(), cutoff: f(), alpha: n(), both: n(), uses: some(5, use) }));
  const textures = some(n(), () => ({ image: n(), mag: n(), min: n(), mip: n(), wrap: [n(), n()] })), images = some(n(), () => { const name = text(), kind = n(), long = n(); at += long; return { name, kind, bytes: b.subarray(at - long, at) }; });

  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  // Only what a triangle uses counts, or a lost corner far away would make the rest tiny.
  for (const { parts } of meshes) for (const p of parts) for (const i of p.order) for (let k = 0; k < 3; k++) { const x = p.place[i * 3 + k]; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }
  const long = Math.max(...hi.map((x, k) => x - lo[k])), scale = LONG / long;
  if (!(long > 0 && Number.isFinite(scale))) return null;
  const turn = TURNS[faces] ?? ((x, z) => [-x, -z]), turned = (list, move) => { const out = new Float32Array(list.length); for (let i = 0; i < list.length; i += 3) { const [x, y, z] = move(list[i], list[i + 1], list[i + 2]), [a, c] = turn(x, z); out.set([a, y, c], i); } return out; };

  const json = { asset: { version: '2.0', generator: 'orc model' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }, bins = [];
  let size = 0;
  const lay = (bytes) => { const pad = (4 - bytes.length % 4) % 4; json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length }); bins.push(bytes, Buffer.alloc(pad)); size += bytes.length + pad; return json.bufferViews.length - 1; };
  const put = (list, type, wide, more = {}) => { json.accessors.push({ bufferView: lay(Buffer.from(list.buffer, list.byteOffset, list.byteLength)), componentType: list instanceof Uint32Array ? WHOLE : FLOAT, count: list.length / wide, type, ...more }); return json.accessors.length - 1; };
  for (const { name, parts } of meshes) {
    const primitives = parts.filter((p) => p.order.length).map((p) => {
      const place = turned(p.place, (x, y, z) => [(x - (lo[0] + hi[0]) / 2) * scale, (y - lo[1]) * scale, (z - (lo[2] + hi[2]) / 2) * scale]), ends = (pick) => [0, 1, 2].map((k) => { let m = place[k]; for (let i = k; i < place.length; i += 3) m = pick(m, place[i]); return m; });
      const attributes = { POSITION: put(place, 'VEC3', 3, { min: ends(Math.min), max: ends(Math.max) }), NORMAL: put(turned(p.normal, (...v) => v), 'VEC3', 3), TEXCOORD_0: put(Float32Array.from(p.uv), 'VEC2', 2) };
      if (p.painted) attributes.COLOR_0 = put(Float32Array.from(p.color), 'VEC4', 4);
      if (p.second) attributes.TEXCOORD_1 = put(Float32Array.from(p.uv1), 'VEC2', 2);
      return { attributes, indices: put(Uint32Array.from(p.order), 'SCALAR', 1), ...(p.material >= 0 && { material: p.material }) };
    });
    if (!primitives.length) continue;
    json.scenes[0].nodes.push(json.nodes.length);
    json.nodes.push({ name, mesh: json.meshes.length });
    json.meshes.push({ name, primitives });
  }

  // A picture that is used as a colour and as data goes in twice: the loader for our own files wants to know which it is.
  const taken = new Map(), picture = (i, kind) => {
    const key = `${i} ${kind}`;
    if (!taken.has(key)) { json.images ??= []; taken.set(key, json.images.length); json.images.push({ ...(taken.has(`${i} ${kind === 'data' ? 'colour' : 'data'}`) && { extras: { again: true } }), name: images[i].name, mimeType: images[i].kind ? 'image/jpeg' : 'image/png', bufferView: lay(images[i].bytes) }); }
    return taken.get(key);
  };
  const texture = (used, kind, more = {}) => {
    if (!used) return null;
    const t = textures[used.index], key = `texture ${used.index} ${kind}`;
    if (!taken.has(key)) {
      json.textures ??= []; json.samplers ??= [];
      taken.set(key, json.textures.length);
      json.textures.push({ source: picture(t.image, kind), sampler: json.samplers.length });
      json.samplers.push({ magFilter: t.mag ? 9729 : 9728, minFilter: [[9984, 9986], [9985, 9987]][t.min][t.mip], wrapS: [10497, 33071, 33648][t.wrap[0]], wrapT: [10497, 33071, 33648][t.wrap[1]] });
    }
    return { index: taken.get(key), texCoord: used.texCoord, ...more };
  };
  for (const x of materials) {
    const [base, glow, metal, bumps, closed] = x.uses, all = { baseColorTexture: texture(base, 'colour'), metallicRoughnessTexture: texture(metal, 'data') }, own = { emissiveTexture: texture(glow, 'colour'), normalTexture: texture(bumps, 'data', { scale: x.bumps }), occlusionTexture: texture(closed, 'data', { strength: x.closed }) };
    const there = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));
    json.materials.push({ name: x.name, pbrMetallicRoughness: { baseColorFactor: x.color, metallicFactor: x.metal, roughnessFactor: x.rough, ...there(all) }, ...there(own), emissiveFactor: x.glow, alphaMode: ['OPAQUE', 'MASK', 'BLEND'][x.alpha], ...(x.alpha === 1 && { alphaCutoff: x.cutoff }), doubleSided: !!x.both, ...(x.shine !== 1 && { extensions: { KHR_materials_specular: { specularFactor: x.shine } } }) });
    if (x.shine !== 1) json.extensionsUsed = ['KHR_materials_specular'];
  }
  json.buffers.push({ byteLength: size });
  const pad = Buffer.from(JSON.stringify(json)), words = Buffer.concat([pad, Buffer.alloc((4 - pad.length % 4) % 4, 32)]), u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
  const feet = turn((lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2).map((v) => -v * scale), there = ([x, y, z]) => { const [a, c] = turn(x, z); return [a * scale + feet[0], (y - lo[1]) * scale, c * scale + feet[1]]; };
  return { scale, tall: (hi[1] - lo[1]) * scale, feet, there, glb: Buffer.concat([u32(0x46546c67, 2, 28 + words.length + size, words.length, 0x4e4f534a), words, u32(size, 0x004e4942), ...bins]) };
}

/** The same file with numbers for the names of its clips: the viewer is built once and can't know any name. */
export function numbered(file) {
  const long = file.readUInt32LE(12), json = JSON.parse(file.toString('utf8', 20, 20 + long));
  json.animations?.forEach((a, i) => { a.name = String(i); });
  const raw = Buffer.from(JSON.stringify(json)), words = Buffer.concat([raw, Buffer.alloc((4 - raw.length % 4) % 4, 32)]), rest = file.subarray(20 + long), head = Buffer.from(file.subarray(0, 20));
  head.writeUInt32LE(20 + words.length + rest.length, 8);
  head.writeUInt32LE(words.length, 12);
  return Buffer.concat([head, words, rest]);
}

/** What orc_moments gives of `many` clips: for each [{ second, lo, hi }], as the actor stands. A clip without any length is one moment. */
export const moments = (raw, many, there) => Array.from({ length: many }, (_, i) => clip(Buffer.from(raw).subarray(raw.length / many * i, raw.length / many * (i + 1)), there));
function clip(b, there) {
  const f = (i) => b.readFloatLE(i * 4), long = f(0), all = Array.from({ length: (b.length / 4 - 1) / 6 }, (_, k) => {
    const [p, q] = [0, 3].map((o) => there([0, 1, 2].map((a) => f(1 + k * 6 + o + a))));
    return { second: 0, lo: p.map((x, a) => Math.min(x, q[a])), hi: p.map((x, a) => Math.max(x, q[a])) };
  });
  all.forEach((m, k) => { m.second = long * k / (all.length - 1); });
  return (long > 0.01 ? all : all.slice(0, 1)).filter((m) => [...m.lo, ...m.hi].every(Number.isFinite));
}
