import {cp, mkdir, readdir} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const name of await readdir('.')){
 if (/^(assets|sounds|vendor)$/.test(name)||/\.(html|css|js)$/.test(name)&&!name.includes('.test.')) await cp(name,'dist/'+name,{recursive:true});
}
