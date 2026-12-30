#!/usr/bin/env node
// The one command of ORC BLOOD. All that this file does is to look whether Node is new enough: an older one breaks over
// the rest before that could say anything. So it is written in the way that also Node 12 can read, which some systems
// still bring. Everything else is in lib/command.mjs.
const wanted = 22, version = process.versions.node;

if (Number(version.split('.')[0]) >= wanted) import('./lib/command.mjs');
else {
  const words = process.argv.slice(2), command = words.find((w) => w !== '--json') || 'orc';
  const what = `this computer has Node ${version}, and orc needs ${wanted} or newer`;
  const fix = 'Install a newer Node from https://nodejs.org, or with nvm: nvm install 24. node --version says which one is used. Then run the same command again.';
  const verdict = command === 'doctor' ? 'fail' : 'void', exit = command === 'doctor' ? 1 : 2;
  if (words.includes('--json')) console.log(JSON.stringify({ command, verdict, exit, problems: [{ where: 'node', what, fix }] }, null, 1));
  else console.log(`WRONG  node: ${what}\n       Do: ${fix}\n${exit === 1 ? 'FAIL, 1 problem' : 'DOESN\'T COUNT, nothing was judged'}`);
  process.exitCode = exit;
}
