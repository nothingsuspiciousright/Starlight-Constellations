import express from 'express';
import http from 'node:http';

// Starlight integration boundary. Express and http.createServer follow
// SillyTavern's server-main.js and server-startup.js. The existing handler
// owns authentication, byte limits, response headers and request bodies.
export function createExpressApp(handler){
 const app=express();
 app.disable('x-powered-by');
 app.set('query parser',false);
 app.use((req,res,next)=>{Promise.resolve().then(()=>handler(req,res)).catch(next)});
 app.use((error,req,res,next)=>{
  if(res.headersSent){res.destroy();return}
  res.writeHead(500,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify({error:'Local server error'}));
 });
 return app;
}
export function createExpressHttpServer(handler){
 const app=createExpressApp(handler);
 return http.createServer(app);
}
