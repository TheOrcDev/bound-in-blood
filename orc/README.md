# The `orc` command of this game

The one command of [ORC BLOOD](https://github.com/TheOrcDev/orc-blood), as it stood at commit 44e2e44, with what Bound in Blood needs: saves, icons and pictures in the display, models that load while one plays, two mouse buttons at once, and the key G for the picture's quality. It is written in Node, without packages.

```sh
node orc/cli/orc.mjs doctor --install   # once: fetches Blood, clang, the linker and a browser without a window
node orc/cli/orc.mjs open               # play the game
node orc/cli/orc.mjs help
```

The tests, the starters and the engine's own source stay in ORC BLOOD's repository, so `orc new` and `orc upgrade` don't work from here. What it fetches lies in one folder, `~/.local/share/orc-blood`, on Windows `%LOCALAPPDATA%\orc-blood`, or what `ORC_HOME` names; an installed ORC BLOOD uses the same one. `cli/CONTRACT.md` says how game and page speak with each other.

MIT or Apache 2.0, as you like; the font `cli/web/letters.ttf` is under the SIL Open Font License 1.1, see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
