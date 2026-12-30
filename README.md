# Bound in Blood

<a href="https://bound-in-blood-18ceb6cc24.vercel.app"><img src="docs/bound-in-blood.jpg" width="838" alt="Bound in Blood, seen from above: in a sunlit forest a bearded barbarian whirls with two axes among root creatures with antlers, two bigger ones throw splinters of bone from the edge; health, rage and skills stand in the display"></a>

You are a barbarian with two axes: fight through a forest and the caves below it, wear what you take from the beaten, and bring down the Buried Stag.

**[Play it in your browser](https://bound-in-blood-18ceb6cc24.vercel.app)**

Bound in Blood is a 3D action game seen from above, made with [ORC BLOOD](https://github.com/TheOrcDev/orc-blood), an open-source game engine for coding agents ([orcblood.dev](https://www.orcblood.dev)). This is its whole source: take it apart, change it, or use its code, models and sounds for a game of your own.

## Keys
| Key | What it does |
|---|---|
| W A S D or the arrow keys | walk |
| Left mouse button | on a monster: strike, three blows in a row; on the ground: walk there. While you walk with the keys it always strikes |
| J | strike towards the mouse |
| Right mouse button or K, held | whirl |
| Space | roll out of the way |
| Q | leap |
| E | throw an axe |
| F | roar |
| 1 | drink from the flask |
| I or B | the bag, everything stands still meanwhile; Escape closes it |
| Mouse wheel | nearer or farther |
| G | picture quality, medium or high |
| M | sound on and off |

**Continue** takes you back to the last fire you rested at, with your level, your gear and your amber: click it or press Enter. **New game** asks before it throws anything away. All of it is kept in your browser, on your computer only. You need a computer with a mouse and a keyboard and a current Chrome, Edge or Brave. There is no version for phones and none for gamepads. Medium is meant for weaker graphics cards, high for stronger ones.

## Run it from the source
You need Linux on x86-64, a Mac with Apple silicon, or Windows 10 or 11 on x86-64, with Node 22 or newer and Git. Everything else is in this repository, also the command that builds the game:

```sh
git clone https://github.com/TheOrcDev/bound-in-blood
cd bound-in-blood
node orc/cli/orc.mjs doctor --install   # once: fetches the tools, about 470 MB (Windows: 940 MB)
node orc/cli/orc.mjs open               # play it in your browser, Ctrl+C ends it
node orc/cli/orc.mjs check              # checks everything a program can judge, and plays the kept games in plays/
```

## Change it with your agent
Start your coding agent in the `bound-in-blood` folder, tell it to read `AGENTS.md` first, and say what should be different, for example:

> Give the moss troll a second blow: when I stand behind it, it lets itself fall backwards. Show me early enough that I can roll away.

What the hero can do is in `game/hero.blood`, how the monsters think in `game/foes.blood`, what falls and what one learns in `game/loot.blood` and `game/goods.blood`, camera and light in `game/picture.blood`, and the forest and the caves in `world/`. The models, sounds and pictures are in `assets/`.

## How it was made
A team of coding agents built it with ORC BLOOD, in steps, and OrcDev directed it: said what the game should be, looked at what came, and sent it back until it was good. Other agents read the code and judged the pictures.

Models and pictures were made with the help of AI tools, directed by OrcDev. The sounds and the music were worked out from numbers, nothing was recorded. What they were made with is not in this repository.

## The engine in this repository
The copy in `engine/` is ORC BLOOD as it stood shortly after version 0.1.1 (commit [44e2e44](https://github.com/TheOrcDev/orc-blood/commit/44e2e44b72d70d26dcc19f77a3057f5e24c72272)), with changes that this game needed; `orc/` is the `orc` command of the same day, with the changes that belong to them.

- In the public engine by now, often in another form: the opening round a hero whom a tree covers, saves, icons and pictures in the display, models that load while one plays, a lamp that others can't push out, thinner foam on a brook, a medium level for weaker cards, a shorter shader for things with pictures of their own, and two mouse buttons at once.
- Only here: the key G for the picture's quality, coarser models for figures that are far away, light and shade of leaves above that nobody draws, light thrown back by the ground, wet patches on the earth and earth at the foot of trees, film colours, plants with holes in their leaves near the ground, short shadows where a foot meets the ground, cheaper soft shadows and darkened corners, and the shape of the window for a game whose buttons are clicked.

`engine/sums.json` names every changed file and why, under `patches`. So use the command in `orc/` here, not a released `orc`, and don't run `orc upgrade`: it would take these changes away. For a game of your own begin with [ORC BLOOD](https://github.com/TheOrcDev/orc-blood) itself.

## Licence
The code, the texts, the models, the pictures, the sounds and the music are under [MIT](LICENSE-MIT) or [Apache 2.0](LICENSE-APACHE), as you like: use them in a game of your own too. Parts of the engine and of its command are taken from others and keep their own licence: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). [CREDITS.md](CREDITS.md) goes through models, pictures and sounds file by file.
