// The text, boxes, icons and images on top of the picture, as `orc_words` writes them (CONTRACT.md). Only as plain text, safe SVG paths and asset images, never as HTML.
import { GameError } from './game.js';

const SVG = 'http://www.w3.org/2000/svg';
const CORNERS = { tl: [0, 0], t: [0.5, 0], tr: [1, 0], l: [0, 0.5], c: [0.5, 0.5], r: [1, 0.5], bl: [0, 1], b: [0.5, 1], br: [1, 1] };
const BOX = /^box (tl|tr|bl|br|[tlcrb]) (-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([0-9a-fA-F]{8})$/;
const TEXT = /^text (tl|tr|bl|br|[tlcrb]) (-?[\d.]+) (-?[\d.]+) ([\d.]+) ([0-9a-fA-F]{8}) (.*)$/;
const ICON = /^icon (tl|tr|bl|br|[tlcrb]) (-?[\d.]+) (-?[\d.]+) ([\d.]+) ([0-9a-fA-F]{8}) ([MLHVCSQTAZmlhvcsqtaz0-9 ,.-]{1,1500})$/;
const IMAGE = /^image (tl|tr|bl|br|[tlcrb]) (-?[\d.]+) (-?[\d.]+) ([\d.]+) ([a-z0-9_/-]+\.(?:webp|jpg|png))(?: ([\d.]+))?$/;

export function readWords(text) {
  return text.split('\n').filter(Boolean).map((line) => {
    let m = BOX.exec(line);
    if (m) return { corner: m[1], x: +m[2], y: +m[3], w: +m[4], h: +m[5], round: +m[6], colour: `#${m[7]}` };
    m = TEXT.exec(line);
    if (m) return { corner: m[1], x: +m[2], y: +m[3], size: +m[4], colour: `#${m[5]}`, says: m[6] };
    m = ICON.exec(line);
    if (m) return { corner: m[1], x: +m[2], y: +m[3], size: +m[4], colour: `#${m[5]}`, path: m[6] };
    m = IMAGE.exec(line);
    if (m && !m[5].startsWith('/') && !m[5].includes('//') && !m[5].endsWith('/.webp') && !m[5].endsWith('/.jpg') && !m[5].endsWith('/.png')) {
      const dim = m[6] === undefined ? 1 : +m[6];
      if (dim >= 0 && dim <= 1) return { corner: m[1], x: +m[2], y: +m[3], size: +m[4], file: m[5], dim };
    }
    throw new GameError(`orc_words wrote a line that can't be read: ${JSON.stringify(line)}`, 'Write `box CORNER X Y W H ROUND RRGGBBAA`, `text CORNER X Y SIZE RRGGBBAA the words`, `icon CORNER X Y SIZE RRGGBBAA PATH` (MLHVCSQTAZ, digits, space, comma, point, minus, at most 1,500 signs), or `image CORNER X Y SIZE FILE [DIM]` (FILE matching [a-z0-9_/-]+.(webp|jpg|png), DIM 0 to 1).');
  });
}

/** What a box is for tell its height and its colour: a low one is a bar or a mark, and other things lie on a high dark one.
 *  Never its width, for a bar that runs out would change its looks on the way. */
export const kindOf = ({ h, colour }) => {
  const [r, g, b] = [1, 3, 5].map((k) => parseInt(colour.slice(k, k + 2), 16));
  return h <= 3 ? 'strip' : h >= 5 && r * 0.3 + g * 0.59 + b * 0.11 < 90 ? 'panel' : 'box';
};

/** Shows them in `place`. Nothing changes on the page while the words stay the same, and `<img>` nodes are reused across pictures. */
export class Words {
  constructor(place, { url = (f) => `assets/${f}`, note = () => {} } = {}) {
    this.place = place;
    this.url = url;
    this.note = note;
    this.shown = '';
    this.pool = new Map();      // file -> HTMLImageElement[]
    this.srcs = new Map();      // file -> string | Promise<string | null> | null
    this.broken = new Set();    // missing or unreadable image files, told once
  }
  miss(file) {
    if (this.broken.has(file)) return;
    this.broken.add(file);
    for (const img of this.pool.get(file) ?? []) { img.style.display = 'none'; img.remove(); }
    this.note({ kind: 'file', text: `assets/${file} didn't come` });
  }
  source(file) {
    if (this.srcs.has(file)) return this.srcs.get(file);
    const got = this.url(file);
    if (got && typeof got.then === 'function') {
      const p = Promise.resolve(got).then((resolved) => {
        this.srcs.set(file, resolved ?? null);
        if (!resolved) { this.miss(file); return null; }
        for (const img of this.pool.get(file) ?? []) {
          if (!this.broken.has(file)) { img.src = resolved; img.style.visibility = ''; }
        }
        return resolved;
      }, () => { this.srcs.set(file, null); this.miss(file); return null; });
      this.srcs.set(file, p);
      return p;
    }
    this.srcs.set(file, got ?? null);
    if (!got) this.miss(file);
    return got ?? null;
  }
  image(file, idx) {
    let list = this.pool.get(file);
    if (!list) { list = []; this.pool.set(file, list); }
    let img = list[idx];
    if (!img) {
      img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.className = 'image';
      img.addEventListener('error', () => this.miss(file), { once: true });
      list.push(img);
      const src = this.source(file);
      if (typeof src === 'string') img.src = src;
      else if (src && typeof src.then === 'function') img.style.visibility = 'hidden';
    }
    return img;
  }
  /** Waits for any currently shown `<img>` elements to finish loading or fail (used by `orc see`). */
  async ready() {
    const wait = [];
    for (const p of this.srcs.values()) if (p && typeof p.then === 'function') wait.push(p);
    if (wait.length) await Promise.all(wait);
    const imgs = [...this.place.querySelectorAll('img.image')];
    await Promise.all(imgs.map((img) => {
      if (!img.src || img.complete) return Promise.resolve();
      return new Promise((done) => { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); });
    }));
  }
  show(text, width, height) {
    const key = `${width} ${height} ${text}`;
    if (key === this.shown) return;
    const unit = Math.min(width, height) / 100;
    this.place.style.setProperty('--unit', `${unit}px`);
    const used = new Map(), nodes = [];
    for (const w of readWords(text)) {
      const [right, down] = CORNERS[w.corner];
      let e;
      if (w.file !== undefined) {
        if (this.broken.has(w.file)) continue;
        const idx = used.get(w.file) ?? 0;
        used.set(w.file, idx + 1);
        e = this.image(w.file, idx);
        if (this.broken.has(w.file)) continue;
      } else {
        e = w.path !== undefined ? document.createElementNS(SVG, 'svg') : document.createElement('div');
      }
      const s = e.style;
      // Inwards from an edge; from a middle to the right and down.
      if (right === 1) { s.left = ''; s.right = `${w.x * unit}px`; } else { s.right = ''; s.left = right ? `calc(50% + ${w.x * unit}px)` : `${w.x * unit}px`; }
      if (down === 1) { s.top = ''; s.bottom = `${w.y * unit}px`; } else { s.bottom = ''; s.top = down ? `calc(50% + ${w.y * unit}px)` : `${w.y * unit}px`; }
      s.transform = `translate(${right === 0.5 ? -50 : 0}%, ${down === 0.5 ? -50 : 0}%)`;
      if (w.file !== undefined) {
        Object.assign(s, {
          width: `${w.size * unit}px`,
          height: `${w.size * unit}px`,
          display: 'block',
          objectFit: 'cover',
          pointerEvents: 'none',
          filter: w.dim < 1 ? `brightness(${+w.dim.toFixed(3)}) saturate(${+(0.15 + 0.85 * w.dim).toFixed(3)})` : '',
        });
      } else if (w.path !== undefined) {
        e.setAttribute('viewBox', '0 0 100 100');
        e.setAttribute('aria-hidden', 'true');
        e.setAttribute('class', 'icon');
        Object.assign(s, { width: `${w.size * unit}px`, height: `${w.size * unit}px`, display: 'block' });
        const p = document.createElementNS(SVG, 'path');
        p.setAttribute('d', w.path);
        p.setAttribute('fill', w.colour);
        p.setAttribute('fill-rule', 'evenodd');
        e.appendChild(p);
      } else if (w.says === undefined) {
        Object.assign(s, { width: `${w.w * unit}px`, height: `${w.h * unit}px`, borderRadius: `${(kindOf(w) === 'strip' ? Math.max(w.round, w.h / 2) : w.round) * unit}px`, backgroundColor: w.colour });
        e.className = kindOf(w);
      } else {
        Object.assign(s, { fontSize: `${w.size * unit}px`, color: w.colour });
        e.className = w.size >= 7 ? 'text title' : 'text';
        e.textContent = w.says;
      }
      nodes.push(e);
    }
    this.place.replaceChildren(...nodes);
    this.shown = key;      // last, so that a line that can't be read is told again
  }
}
