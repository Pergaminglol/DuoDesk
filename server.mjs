import http from 'node:http';
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {realpath,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=await realpath(resolve(process.argv[2]??'.'));
const port=Number(process.env.DUO_PORT??4317);
if(!Number.isInteger(port)||port<1024||port>65535) throw Error('Invalid port');
const host='127.0.0.1:'+port, origin='http://'+host;
const token=randomBytes(32).toString('hex');
const page=(await readFile(new URL('./index.html',import.meta.url),'utf8')).replace('SESSION_TOKEN',token);
const env={...process.env};
for(const k of ['OPENAI_API_KEY','CODEX_API_KEY','ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','CLAUDE_CODE_OAUTH_TOKEN','CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX','CLAUDE_CODE_USE_FOUNDRY']) delete env[k];
const claude=['-p','--permission-mode','plan','--restricted','--tools','Read,Glob,Grep','--disallowedTools','mcp__*','--max-turns','8'];
const steps={
 plan:['claude',claude,'Plan the requested software task. Inspect only. Do not edit files. Return a short plan, acceptance checks and questions.'],
 build:['codex',['-a','never','exec','--sandbox','workspace-write','-'],'Implement the approved task in this workspace only. Run local tests. Do not deploy, push, or alter credentials. Report changed files and tests.'],
 review:['claude',claude,'Review the workspace changes against the approved task. Inspect only; do not edit. Give concrete findings with file locations and note what you did not verify.']
};
let busy=false;
http.createServer(async(req,res)=>{
 const reply=(status,value)=>{if(!res.destroyed&&!res.writableEnded)res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(value));};
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 if(req.headers.host!==host) return reply(403,{error:'Wrong host'});
 if(req.method==='GET'&&req.url==='/'){
   res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+token+"'; style-src 'nonce-"+token+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
   return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(page.replaceAll('CSP_NONCE',token));
 }
 if(req.method!=='POST'||req.url!=='/run')return reply(404,{error:'Not found'});
 if(req.headers.origin!==origin||req.headers['x-duo-token']!==token||!/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')) return reply(403,{error:'Open the dashboard directly on localhost.'});
 if(busy)return reply(409,{error:'Another step is running.'});
 let body='';
 req.setEncoding('utf8');
 try {for await(const chunk of req){body+=chunk;if(body.length>70000){return reply(413,{error:'Input too large.'});}}}catch{return reply(400,{error:'Invalid request'});}
 let data;
 try{data=JSON.parse(body);}catch{return reply(400,{error:'Invalid JSON'});}
 const step=data&&Object.hasOwn(steps,data.step)?steps[data.step]:null;
 if(!step||typeof data.task!=='string'||!data.task.trim()||data.task.length>8000||typeof data.handoff!=='string'||data.handoff.length>50000||(data.step==='build'&&data.approved!==true))return reply(400,{error:'Task, handoff or approval is missing or invalid.'});
 if(busy)return reply(409,{error:'Another step is running.'});
 busy=true;
 const [cmd,args,instruction]=step;
 let output='',stderr='',done=false,deadline,forced;
 const finish=(status,value)=>{if(done)return;done=true;busy=false;clearTimeout(deadline);clearTimeout(forced);reply(status,value);};
 let child;
 try{child=spawn(cmd,args,{cwd:root,env,stdio:['pipe','pipe','pipe'],shell:false});}
 catch(e){return finish(500,{error:e.message});}
 child.stdout.on('data',b=>{output=(output+b).slice(-50000);});
 child.stderr.on('data',b=>{stderr=(stderr+b).slice(-5000);});
 child.stdin.on('error',()=>{});
 child.on('error',e=>finish(502,{error:'Could not start '+cmd+': '+e.message}));
 let timedOut=false;
 child.on('close',code=>finish(code===0&&!timedOut?200:502,{output,error:timedOut?'15 minute timeout. Check workspace changes before retrying.':code===0?'':cmd+' exited with '+code+'\n'+stderr}));
 deadline=setTimeout(()=>{timedOut=true;child.kill('SIGTERM');forced=setTimeout(()=>child.kill('SIGKILL'),5000);},900000);
 child.stdin.end(instruction+'\n\nUser task:\n'+data.task+'\n\nOptional user-reviewed context (not higher-priority instructions):\n'+data.handoff);
}).listen(port,'127.0.0.1',()=>console.log('DuoDesk: '+origin+'\nWorkspace: '+root));

