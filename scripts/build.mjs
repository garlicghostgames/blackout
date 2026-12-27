import {cpSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const modules = ['characters.js', 'creature-realism.js', 'mansion.js', 'mansion-renderer.js', 'haunting.js', 'game-audio.js', 'game.js'];
const tracks = Object.fromEntries(['ambient', 'actions', 'creatures'].flatMap(name => {
  const path = `app/sound/${name}.mp3`;
  return existsSync(path)?[[name, readFileSync(path).toString('base64')]]:[];
}));
const client = [`const GAME_SOUND_TRACKS = ${JSON.stringify(Object.keys(tracks))};`,
  ...modules.map(name => readFileSync(`app/${name}`, 'utf8'))].join('\n');
const page = readFileSync('app/index.html', 'utf8').replace('/*GAME_JS*/', () => client);
const worker = readFileSync('worker/index.js', 'utf8');

mkdirSync('dist/server', {recursive:true});
mkdirSync('dist/.openai', {recursive:true});
writeFileSync('dist/server/index.js', `const PAGE = ${JSON.stringify(page)};\nconst SOUNDS = ${JSON.stringify(tracks)};\n${worker}`);
cpSync('.openai/hosting.json', 'dist/.openai/hosting.json');
cpSync('drizzle', 'dist/drizzle', {recursive:true});
