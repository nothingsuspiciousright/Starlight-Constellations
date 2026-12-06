import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
const routes=new Map([['/',['index.html','text/html']],['/style.css',['style.css','text/css']],['/reader.js',['reader.js','text/javascript']],['/reader-worker.js',['reader-worker.js','text/javascript']],['/reader-core.js',['reader-core.js','text/javascript']],['/shell.js',['shell.js','text/javascript']],['/mobile',['mobile.html','text/html']],['/mobile.css',['mobile.css','text/css']],['/mobile.js',['mobile.js','text/javascript']]]);
const port=Number(process.env.PORT||8787);
createServer(async(req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;const route=routes.get(pathname);
    if(req.method!=='GET'||!route){res.writeHead(404);res.end('Not found');return}
    try{const data=await readFile(new URL('./public/'+route[0],import.meta.url));res.writeHead(200,{'Content-Type':route[1]+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; worker-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors "+(pathname==='/'?"'self'":"'none'")+"; frame-src 'self'; base-uri 'none'"});res.end(data)}
    catch{res.writeHead(500);res.end('Read error')}
}).listen(port,'127.0.0.1',()=>{const url='http://127.0.0.1:'+port;console.log('First Light: '+url);if(process.argv.includes('--open')&&process.platform==='win32'){const child=spawn('explorer.exe',[url+(process.argv.includes('--mobile')?'/mobile':'')],{detached:true,stdio:'ignore'});child.on('error',()=>console.log('Open the URL manually.'));child.unref()}});
