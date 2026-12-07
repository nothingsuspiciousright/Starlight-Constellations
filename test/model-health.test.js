import test from 'node:test';import assert from 'node:assert/strict';import {modelHealth,parsePestcoreHealth,recordModelHealth} from '../lib/model-health.js';
test('Pestcore authenticated status uses exact same origin and caches separately by key',async()=>{
 let calls=0;const mock=async(url,o)=>{calls++;assert.equal(url.href,'https://pestcore.org/models/health');assert.equal(o.method,'GET');assert.equal(o.redirect,'error');assert.match(o.headers.Authorization,/^Bearer key/);return Response.json({data:[{id:'neon',provider:'google-ai',healthy:true,last_status_code:503,error_count:1}],window_seconds:300,error_threshold:3})};
 const a={endpoint:'https://pestcore.org/proxy/google-ai/v1',key:'key1'};
 const v=await modelHealth(a,mock);assert.equal(v.rows[0].healthy,true);assert.equal(v.rows[0].lastStatus,503);await modelHealth(a,mock);assert.equal(calls,1);await modelHealth({...a,key:'key2'},mock);assert.equal(calls,2);
 const j=await modelHealth({endpoint:'https://vip.jewproxy.tech',key:'key1'},mock);assert.equal(j.provider,'jewproxy');assert.equal(j.status,'unsupported');assert.equal(calls,2);
 const spoof=await modelHealth({endpoint:'https://pestcore.org.evil.test',key:'key1'},mock);assert.equal(spoof.status,'unsupported');assert.equal(calls,2);
});
test('local generation observations stay on exact route and key',async()=>{
 const config={url:new URL('https://vip.jewproxy.tech/proxy/google-ai/v1/chat/completions'),protocol:'openai',model:'neon',key:'secret'};
 recordModelHealth(config,{success:false,httpStatus:422});const v=await modelHealth({endpoint:'https://vip.jewproxy.tech',key:'secret'});assert.equal(v.local[0].base,'https://vip.jewproxy.tech/proxy/google-ai/v1');assert.equal(v.local[0].httpStatus,422);assert.equal((await modelHealth({endpoint:'https://vip.jewproxy.tech',key:'other'})).local.length,0);assert(!JSON.stringify(v).includes('secret'));
 assert.equal(parsePestcoreHealth({data:[{id:'unknown'}]}).rows[0].healthy,null);
});
