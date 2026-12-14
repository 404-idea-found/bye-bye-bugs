// Keep the documented localhost default and accept standard preview host/port flags.
import {spawn} from 'node:child_process';
const args=process.argv.slice(2);
const value=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback;
const host=value('--host','127.0.0.1'),port=value('--port','4173');
if(!host || !/^\d+$/.test(port))throw new Error('Usage: npm run dev -- --host 127.0.0.1 --port 4173');
const server=spawn('python3',['-m','http.server',port,'--bind',host],{stdio:'inherit'});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.kill(signal));
server.on('error',error=>{console.error(error.message);process.exitCode=1;});
server.on('exit',code=>{process.exitCode=code??0;});
