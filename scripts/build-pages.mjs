import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
export const PAGES_API_BASE='https://blackout.arcanezinnia128.chatgpt.site';

// Pages serves the real game and local sound assets. It needs no Worker or
// database of its own; authenticated room requests use the existing server.
export function buildPages(output=resolve(root,'docs')){
 const modules=['characters.js','creature-realism.js','mansion.js','mansion-renderer.js','haunting.js','game-audio.js','game.js'];
 const tracks=['ambient','actions','creatures'].filter(name=>existsSync(resolve(root,'app/sound/'+name+'.mp3')));
 const client=[
  'const GAME_SOUND_TRACKS = '+JSON.stringify(tracks)+';',
  'const GAME_API_BASE = '+JSON.stringify(PAGES_API_BASE)+';',
  'const GAME_SOUND_BASE = "./sound/";',
  ...modules.map(name=>readFileSync(resolve(root,'app',name),'utf8'))
 ].join('\n');
 const page=readFileSync(resolve(root,'app/index.html'),'utf8').replace('/*GAME_JS*/',()=>client);
 mkdirSync(resolve(output,'sound'),{recursive:true});
 writeFileSync(resolve(output,'index.html'),page);
 writeFileSync(resolve(output,'.nojekyll'),'');
 for(const name of tracks)copyFileSync(resolve(root,'app/sound/'+name+'.mp3'),resolve(output,'sound/'+name+'.mp3'));
 copyFileSync(resolve(root,'app/sound/SOURCES.md'),resolve(output,'sound/SOURCES.md'));
 return output;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 console.log('GitHub Pages game built: '+buildPages());
}
