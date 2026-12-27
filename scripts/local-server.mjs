// Local development server for the same worker, using an ephemeral SQLite D1 adapter.
// Node.js 22.13+ (Node 24 recommended); no npm packages or cloud credentials needed.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import worker from '../dist/server/index.js';
const root=resolve(fileURLToPath(new URL('..',import.meta.url))),db=new DatabaseSync(':memory:');
db.exec(readFileSync(resolve(root,'drizzle/0000_rooms.sql'),'utf8'));
const D1={
 prepare(sql){return{bind(...args){return{
   first:()=>db.prepare(sql).get(...args)??null,
   all:()=>({results:db.prepare(sql).all(...args)}),
   run:()=>({meta:db.prepare(sql).run(...args)})
 }}}},batch(writes){db.exec('BEGIN');try{const rows=[];for(const w of writes)rows.push(w.run());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
};
const port=Number(process.env.PORT)||8791;
createServer(async(req,res)=>{try{const chunks=[];let len=0;for await(const c of req){len+=c.length;if(len>85000){res.writeHead(413);res.end('Too large');return;}chunks.push(c)}const url='http://127.0.0.1:'+port+req.url,init={method:req.method,headers:req.headers};if(!['GET','HEAD'].includes(req.method))init.body=Buffer.concat(chunks);const r=await worker.fetch(new Request(url,init),{DB:D1});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch(e){console.error(e.message);res.writeHead(500,{'Content-Type':'text/plain'});res.end('Local server error')}}).listen(port,'127.0.0.1',()=>console.log('BLACKOUT local server: http://127.0.0.1:'+port+'/'));
