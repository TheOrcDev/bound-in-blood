# Bound in Blood: for agents

This is **Bound in Blood**, a whole game made with ORC BLOOD in **Blood 0.0.23** (browser WebGPU, single-player 3D): one barbarian with two axes, seen from above, fights through a forest and its caves to the Buried Stag.

**The command is in this folder: `node orc/cli/orc.mjs`.** Wherever this file or `engine/kit/README.md` says `orc`, write that. The released `orc` doesn't know this game's saves, its pictures in the display and its loading while one plays, so don't use it here, and don't run `orc upgrade` or `orc new` in this folder.

## Where things are

| Where | What |
|---|---|
| `game/game.blood` | the game's state, the keys (`about`), one step, winning and losing; begin here |
| `game/hero.blood`, `game/foes.blood` | what he can do, and how each monster thinks and strikes |
| `game/loot.blood`, `game/goods.blood`, `game/bag.blood` | what falls, what one wears and learns, the bag |
| `game/picture.blood`, `game/hud.blood`, `game/gore.blood` | camera, light and figures; the display; blood on the ground |
| `game/menu.blood` | the buttons of the first screen, after a fall and after the end, Continue and New game among them |
| `game/heard.blood` | which sound and which music when |
| `world/` | the places: `places.blood` and `path.blood` say where, `forest.blood`, `ring.blood` and `depths.blood` draw them |
| `game/own_player.blood` | a player that plays the game by itself, for `orc play --auto` |
| `game/stage.blood` | scenes by seed: `seed 1000` hounds, `1003` the cave, `1005` the troll, `1006` the Stag |
| `plays/` | kept games that have to come out the same: `orc check` plays them |

- `engine/` is ORC BLOOD with changes of this game: `engine/sums.json` names each changed file and why, under `patches`. `engine/kit/README.md` is the guide of the version the game began from, and it doesn't tell of all of them.
- `game/order.blood` says in which order files load. It was written by a program: a model that is missing there still loads, only later.
- What the models, pictures and sounds were made with is not in this repository, nor are our plans and notes. Where a remark in the code names a file that isn't here (`sound/make.mjs`, `rig/trails.mjs`, `scripts/order.mjs`, `plan.md` and the like), it means those.
- `tools/files.json` says of every file that isn't plain text whose it is; ORC BLOOD's guard reads it before a commit goes out. A new model, picture or sound gets its line there and in `CREDITS.md`. The models and pictures here are under MIT or Apache 2.0, like the code.

Everything below is the general guide for a game made with ORC BLOOD.

Read one file at a time. Many agents' tools show only the beginning of a long output, and several files in one `cat` are soon too long. Every guide in `engine/docs/` and `engine/kit/README.md` fits by itself; read a file above 30 KB, such as `engine/plain/shader.blood`, in parts (`wc -c` shows the size).

## Commands

Run everything through `orc` — never invoke `blood` directly in parallel (two Blood runs in one folder cancel each other, `blood` is not on `PATH`, and `orc` sets the wasm32 workarounds).

```sh
orc doctor [--install]                   # check or install Blood 0.0.23, clang, wasm-ld, browser
orc check [--quick | --tests] [--json]   # full check, --quick (types and rules, in seconds) or --tests (those and the unit tests, for tuning)
orc see [play] [--strip 12] [--at 7.6s]  # shot, strip, or --film, from that time on -> .orc/see/; --no-words, --json
orc see --from 0,20,30 --to 0,0,0        # free camera shot (never changes game numbers)
orc see win --at 3s --at 16s --from eyes --from 26,16,22 --to 0,1,-6   # several moments and cameras: ONE run, one browser start; review a scene like this
orc see win --film --for 5s --level low  # a film; says how long it takes, and what is there stays playable when it is ended early
orc play win [--watch ship.x,sound.pass] # run plays/win.play, check expects, watch numbers and how often a sound began
orc play --auto [--write FILE] [--json]  # drive the game via auto(); optionally record a play
orc model FILE.glb [--json]              # is this model or figure fit: its measures, clips, joints; a sheet from eight sides and one of its clips -> .orc/see/
orc sound [hit] [--json]                 # measure the game's sounds; with a name also .png and .wav in .orc/sound/
orc open [--no-browser]                  # for a person: play it in one's own browser, Ctrl+C ends it
orc publish [--one-file]                 # the finished game: publish/ for a web host, or all of it in one publish.html that opens by a double click
orc blood guide list                     # list Blood's built-in guide topics (std, language, traps, ...)
orc blood map --sig 'kit.*'              # list signatures in a package or module; until the tools are there, read engine/kit itself
orc blood show NAME                      # inspect a symbol's docs, signature, or callers
```

- Every `orc` command prints short text by default or `--json`. Exit codes: `0` pass, `1` fail, `2` not counted (bad flags, missing tool, or play with no `expect`).
- `orc check` always ends by listing what it did **not** check. Tell the person that too, above all when the game's unit tests could not run because this computer has no clang. Never report "done" without looking at a picture (`orc see`) and running a play (`orc play`).
- End your answer to a person with how to play, as its last line: `orc open` and this folder's full path, with `orc` called the way you call it yourself. Never put that path into a file of the game. Say above it what to do with that line, for not everybody has used a terminal: open one, paste the line, press Enter; the game opens in the browser, and Ctrl+C ends it. If the game looks with the mouse (`.mouse(.Look)`), add: click the picture first, that click only takes the mouse, and Escape gives it back.
- Whoever doesn't want a terminal gets a page: `orc publish --one-file` makes `publish.html`, which opens by a double click in Chrome and can be sent to a friend. Offer it, or make it at once if they seem new to this.
- Keep passing plays in `plays/*.play`: `orc check` re-runs kept plays so earlier behavior cannot regress silently.
- In a unit test (`game/*_tests.blood`) compare two values: `assert reached >= 5` shows both when it fails, a plain condition such as `assert all_reached` shows none. Write one test for each case instead of a loop over them, or the answer doesn't say which one failed.

`orc help COMMAND` says more about each; `orc help play` is all there is to know about writing a play:

```
# plays/win.play
wait 1s
until state = won within 60s hold thrust
expect score >= 3
```

## Looks

Before you change how something looks, read `engine/docs/looks.md`. Then look at large pictures (`orc see still --at 0.3s --at 0.6s --size 1440x810`), beside the same ones from before your change.

## Folder layout

- `workspace.blood` — pinned Blood version and workspace members.
- `world/` — the places, see above.
- `game/` — the game's code (`package.blood`, `game.blood`, and `web.blood` — leave `web.blood` as generated). All `.blood` files in it begin with `namespace game` and see each other without any import.
- `engine/` — vendored engine packages (`engine/kit/README.md`) and `engine/docs/` copied by `orc new`, and `engine/art/`, which makes models. **Do not edit `engine/`.**
- `art/` — if you make models: one `NAME.mjs` for each, which writes `assets/NAME.glb`.
- `assets/` — files loaded by the game.
- `plays/` — deterministic `.play` scripts, and `kept.json`, orc's list of those that passed.
- `CREDITS.md` — who made the game, and whose each file in `assets/` is; `orc publish` asks for it.
- `CLAUDE.md`, `GEMINI.md` — only lead to this file.

## Non-obvious rules

1. **Blood is not Rust or TypeScript.** Read `engine/docs/blood.md` and use `orc blood guide|map|show` before guessing:
   - No `use`/`import`, no `::` (use `.`), no `let mut` (`let` is mutable), no `as` casts (use `.to_f32()`, `.to_u64()`), no `usize`, no `/* */`, no `if let` (use `is` or `let ... else`), no `dyn`.
   - Every `const` needs `: Type`. Repeat `mut` at call sites (dot receiver `mut` is automatic); `move` is optional at call sites and values passed to `push`/`insert` are moved anyway.
   - Methods are `Type.name(x: Type, ...)`; traits use `impl Trait for Type`; `self` is reserved.
   - Enum values need `.Variant` or `Enum.Variant`. Derive `Eq` for `==`, derive `Copy` to copy, never derive `Clone`.
   - Return type goes before `needs` and `fails`. No `std.sys.Stdio` in game code — report values in `numbers` and inspect with `orc play --watch`.
2. **Never read a clock.** `step` runs at fixed `1/60` s (`kit.STEP`). Seed all randomness with `kit.dice(seed, "name")`. `draw` starts with an empty `kit.Picture` and must not mutate game state.
3. **Wire state, numbers, and restart cleanly.** Return `.Menu`, `.Playing`, `.Won`, or `.Lost` from `fn state`. Emit finite numbers in the same order every step via `n.number`/`n.count`/`n.place`/`n.flag`/`n.word`. Make restart an action in `about()` so plays can test win, loss, and restart.
4. **Never position HUD in pixels.** Use `p.words.text(.TopLeft, ...)` / `.box` / `.bar` (hundredths of `min(width, height)`).
5. **Diagnose black frames first.** Run `orc see --json` for shader/GPU errors, missing files, camera pose, and draw count.
6. **Check conventions before placing meshes or lights.** Read `engine/docs/first-page.md` (+Y up, -Z ahead, metres, CCW, camera-relative, reverse-Z, linear light, `kit.camera` lens in degrees).
7. **Software rendering is for looks only.** Never use headless software WebGPU for frame-time benchmarks.
