import {splitMessage,markdownBlocks,inlineTokens,displaySpaces} from './manuscript-core.js';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
function inline(host,text,drop){
 for(const token of inlineTokens(text)){
  const node=token.kind==='text'?host:el(token.kind);
  if(drop?.pending&&token.kind!=='code'){
   const m=/\p{L}/u.exec(token.text);
   if(m){node.append(document.createTextNode(token.text.slice(0,m.index)),el('span','drop-cap',m[0]),document.createTextNode(token.text.slice(m.index+m[0].length)));drop.pending=false}
   else node.append(document.createTextNode(token.text));
  }else node.append(document.createTextNode(token.text));
  if(node!==host)host.append(node);
 }
}
function markdown(host,text,drop){
 if(text.length>256000){host.append(el('div','large-prose',displaySpaces(text)));return}
 for(const b of markdownBlocks(text)){
  if(b.kind==='rule'){host.append(el('hr','manuscript-rule'));continue}
  if(b.kind==='codeblock'){const pre=el('pre','manuscript-code');pre.append(el('code','',b.text));host.append(pre);continue}
  const n=el(b.kind==='heading'?'h'+b.level:b.kind==='quote'?'blockquote':'p',b.kind==='list'?'manuscript-list':'');
  if(b.kind==='list')n.append(el('span','list-marker',b.marker==='-'||b.marker==='*'?'• ':b.marker+' '));
  inline(n,b.text,b.kind==='paragraph'?drop:null);host.append(n);
 }
}
const labels={location:'',date:'',time:'',time_of_day:'',weather:'',temperature:'',temp:'',temperature_c:'',temperature_f:'',sensory_palette:'',senses:''};
function details(kind,text,label,rowId,index,folds){
 const d=el('details','recap manuscript-'+kind),key=rowId+':'+index+':'+kind;
 d.append(el('summary','',label));const content=el('div','fold-content');d.append(content);let rendered=false;
 const fill=()=>{if(!rendered){markdown(content,text);rendered=true}};d.open=folds.has(key);if(d.open)fill();d.addEventListener('toggle',()=>{if(d.open){folds.add(key);if(folds.size>2000)folds.delete(folds.values().next().value);fill()}else folds.delete(key)});return d;
}
export function renderManuscript(article,row,mode,folds){
 const body=el('div','body');if(mode==='raw'){body.textContent=row.text;article.append(body);return}
 const {parts,large}=splitMessage(row.text),drop={pending:row.id===0&&row.role!=='system'&&document.body.dataset.drop!=='off'};
 // Keep .body restricted to narrative for legacy tests/selection. Put metadata beside it,
 // preserving ordering for transitions and in-story paper elements.
 let prose=body,added=false;function attach(){if(!prose.isConnected&&!article.contains(prose)){article.append(prose);added=true}}
 if(row.reasoning&&mode!=='book')article.append(details('reasoning',row.reasoning,"ORACLE'S REVERIE",row.id+':'+row.chosen,'extra',folds));
 for(const [i,p] of parts.entries()){
  if(p.kind==='prose'){attach();markdown(prose,p.text,drop);continue}
  if(p.kind==='transition'){attach();prose.append(el('div','scene-transition','✧  '+p.text+'  ✧'));continue}
  if(p.kind==='paper'){attach();const paper=el('section','manuscript-paper');paper.append(el('div','paper-title','✧ '+p.label));markdown(paper,p.text);prose.append(paper);continue}
  if(mode==='book')continue;
  if(p.kind==='header'){
   const h=el('div','scene-header manuscript-header');h.append(el('span','','✦'));
   for(const [k,v] of p.fields){const line=el(k==='location'?'strong':'small','header-field');line.textContent=(Object.hasOwn(labels,k)?'':k+' · ')+v;h.append(line)}article.append(h);
  }else if(p.kind==='stat'){const box=el('section','mini-stat manuscript-stat');box.append(el('div','stat-label','✧ '+p.label));markdown(box,p.text);article.append(box)}
  else if(p.kind==='recap'||p.kind==='reasoning')article.append(details(p.kind,p.text,p.kind==='recap'?'RECAP':"ORACLE'S REVERIE",row.id+':'+row.chosen,i,folds));
  if(added)prose=el('div','body manuscript-continuation');
 }
 if(!added){article.append(body)}
 if(large)article.append(el('div','muted','Очень длинное сообщение · упрощённый рендеринг'));
}
