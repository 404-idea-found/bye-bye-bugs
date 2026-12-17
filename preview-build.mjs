import {mkdir, readFile, writeFile, readdir, cp} from 'node:fs/promises';
await mkdir('dist/client',{recursive:true});
await mkdir('dist/server',{recursive:true});
for(const name of await readdir('.')){
 if (/^(assets|sounds|vendor)$/.test(name)||/\.(html|css|js)$/.test(name)&&!name.includes('.test.')) await cp(name,'dist/client/'+name,{recursive:true});
}
const rules=(await Promise.all(['difficulty.js','save-code.js'].map(file=>readFile(file,'utf8')))).join('\n');
const service=await readFile('cloud/players.mjs','utf8');
const handler=`
export default {
 async fetch(request,env) {
  const path=new URL(request.url).pathname;
  if(path!=='/api/players')return env.ASSETS.fetch(request);
  if(request.method==='GET')return leaderboard(env.DB);
  if(request.method==='POST')return playerRequest(request,env.DB);
  return new Response(null,{status:405});
 }
};
`;
await writeFile('dist/server/index.js',rules.replaceAll('export ','')+'\n'+service.replace(/^import [^;]+;/gm,'').replaceAll('export ','')+handler);
