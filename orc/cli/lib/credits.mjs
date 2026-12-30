// Whose the files in assets/ are, as CREDITS.md says it. orc publish puts no game online with one of which nobody has said that. It is a reminder for
// honest people and no lock: one form of line is read, by the exact path, and nothing else in the text.
import fs from 'node:fs';
import path from 'node:path';
import { filesIn } from './project.mjs';

export const SOUNDS = /\.(wav|mp3)$/i;
/** What somebody made and may have rights in: sounds, models, pictures, fonts. Also what the engine can't read, for all of assets/ goes online. */
export const WHOSE = /\.(wav|mp3|ogg|flac|m4a|aac|opus|glb|gltf|obj|fbx|blend|vrm|dae|stl|usdz|png|jpe?g|webp|avif|gif|svg|hdr|exr|ktx2|dds|tga|bmp|tiff?|ttf|otf|woff2?)$/i;
const FORM = 'WHO MADE IT, LICENCE';
/** An author may be unknown, if something else is told. */
const NOBODY = /\b(author|artist|creator|maker):? (unknown|not known)\b|\bunknown (author|artist|creator|maker)\b|^unknown(?=,)/i;
const NO_ANSWER = /\b(unknown|not known|unclear|not sure|to-?do|tbd|don.?t know|n\/a)\b|^(none|nobody|placeholder)\W*$/i;
/** The words of the form itself, in capitals: "MIT licence" is an answer. */
const UNFILLED = /WHO MADE IT|WHERE FROM|\bLICENCE[\s.`]*$/;

/** Those of these files that have no line `- assets/PATH: WHO, LICENCE`. A path that ends with / is a folder and counts for all in it, but not one for
 *  the whole of assets/, for that would count for whatever is put there later. A line may name several, with commas between them. */
export function nameless(credits, files) {
  const named = [];
  for (const [, paths, told] of (credits ?? '').normalize().matchAll(/^\s*[-*] +`?(assets\/.+?)`?:\s+(.+?)\s*$/gm)) {
    const rest = told.replace(NOBODY, '');
    if (!NO_ANSWER.test(rest) && !UNFILLED.test(rest) && /[\p{L}\p{N}]{2}/u.test(rest)) named.push(...paths.split(/`?,\s*`?(?=assets\/)/).map((p) => p.trim().slice(7)).filter(Boolean));
  }
  return files.filter((f) => !named.some((n) => n === f.normalize() || (n.endsWith('/') && f.normalize().startsWith(n))));
}
/** The files in assets/ that need a line and have none, for all of them go online, and not only those that the game names. */
export function uncredited(game, which = WHOSE) {
  const files = filesIn(path.join(game, 'assets')).filter((f) => which.test(f));
  let credits = null;
  try { credits = fs.readFileSync(path.join(game, 'CREDITS.md'), 'utf8'); } catch { /* then nothing stands there */ }
  const folders = new Map(), out = [];
  for (const f of nameless(credits, files)) { const d = path.posix.dirname(f); folders.set(d, [...(folders.get(d) ?? []), f]); }
  const say = (what, line, more = '') => out.push({ where: 'CREDITS.md', what: `it doesn't say whose ${what}`, fix: `Write this line, in just this form: - ${line}: ${FORM}.${more} If you don't know, don't guess: ask whoever brought it. "Unknown" is no answer: then take it out.` });
  // sixty steps in a folder are one thing to do and not sixty
  for (const [d, list] of folders) {
    if (list.length < 3) for (const f of list) say(`assets/${f} is`, `assets/${f}`);
    else if (d !== '.') say(`the ${list.length} files in assets/${d}/ are`, `assets/${d}/`, ' It counts for all in that folder; what in it is by somebody else needs a line of its own.');
    else say(`${list.length} files right in assets/ are`, list.map((f) => `assets/${f}`).join(', '), ' One line may name several files that are by the same person.');
  }
  return out;
}
