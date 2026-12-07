// Display-only parser. Never mutates original source or executes imported HTML.
const transitions=new Set(['TIMESKIP','DATE CHANGE','TIME OF DAY CHANGE','WEATHER CHANGE','LOCATION CHANGE','POV CHANGE','INTERLUDE','MEANWHILE','FLASHBACK','DREAM','MEMORY','DISPLAY','WORLDBUILDING','RUMOR','NEWS','FORESHADOW','SPECULATION','SPOILER','FACTS','TRIVIA','DIARY','NOTE','LETTER']);
export const displaySpaces=s=>String(s??'').replace(/\u2800/g,' ');
const clean=s=>displaySpaces(s).trim();
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|apos|#39);/g,x=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&#39;':"'"})[x]);
// Local display effects derived exclusively from the header weather attribute.
export function headerStarfall(value){
 const s=displaySpaces(value).normalize('NFC').toLowerCase().slice(0,1000);
 return s.split(/[·;,\n]/u).some(part=>!/(?:^|\s)(?:без|нет|no|without|not)\s+(?:[а-яёa-z]+\s+){0,2}(?:зв[её]зд|метеор|star|meteor)/iu.test(part)&&/(?:зв[её]здопад[а-яё]*|метеорн[а-яё]*\s+(?:дожд[а-яё]*|поток[а-яё]*)|падающ[а-яё]*\s+зв[её]зд[а-яё]*|зв[её]здн[а-яё]*\s+неб[а-яё]*|млечн[а-яё]*\s+пут[а-яё]*|космическ[а-яё]*\s+пыл[а-яё]*|\bstarfall\b|\bshooting stars?\b|\bfalling stars?\b|\bmeteor showers?\b|\bmeteor showers?\b|\b(?:starlit|starry) sk(?:y|ies)\b|\bcosmic dust\b|\bmilky way\b|🌠)/iu.test(part))
}
export function headerWeather(value){
 const s=displaySpaces(value).normalize('NFC').toLowerCase().slice(0,500).trim();
 if(!s||/^(?:[-—–]+|none|unknown|n\/a|нет|неизвестно)$/u.test(s))return '';
 if(/(?:без\s+осадков|осадков\s+нет|без\s+(?:снега|дождя|тумана)|no\s+(?:precipitation|rain|snow|fog)|(?:дождь|снег|ливень|метель)\s+(?:прекратил[а-яё]*|стих[а-яё]*|закончился|закончилась)|(?:rain|snow)\s+(?:has\s+)?stopped)/u.test(s))return '';
 if(headerStarfall(s))return 'starfall';
 const words=s.match(/[\p{L}\p{M}]+/gu)??[],has=re=>words.some(w=>re.test(w));
 if(has(/^(?:снег[а-яё]*|снеж[а-яё]*|метел[а-яё]*|вьюг[а-яё]*|пург[а-яё]*|snow(?:fall|y|ing|flakes?)?|blizzard|sleet)$/u)||/[❄🌨]/u.test(s))return 'snow';
 if(has(/^(?:дожд[а-яё]*|ливень|ливн[а-яё]*|морос[а-яё]*|гроза|грозов[а-яё]*|rain(?:fall|y|ing)?|drizzle|downpour|thunderstorm|shower[s]?)$/u)||/[🌧⛈]/u.test(s))return 'rain';
 if(has(/^(?:туман[а-яё]*|дымк[а-яё]*|дым|мгл[а-яё]*|fog(?:gy)?|mist(?:y)?|haze|smoke|smoky)$/u)||s.includes('🌫'))return 'fog';
 if(has(/^(?:светляч[а-яё]*|светляк[а-яё]*|firefl(?:y|ies))$/u))return 'fireflies';
 if(has(/^(?:сакур[а-яё]*|sakura)$/u))return 'petals';
 if(has(/^(?:листопад[а-яё]*|момидзи|momiji)$/u)||s.includes('🍁'))return 'leaves';
 if(has(/^(?:пепел|пепл[а-яё]*|угольк[а-яё]*|ember[s]?|ash)$/u))return 'embers';
 if(has(/^(?:солнечн[а-яё]*|sunbeam[s]?|sunlight|sunny)$/u)||s.includes('☀'))return 'sun';
 return '';
}
export function headerFields(s){
 const out=[];for(const m of s.matchAll(/([a-zA-Z_][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))out.push([m[1],decode(m[2]??m[3])]);return out;
}
export function recapText(s){
 const m=/^\s*<details(?:\s[^>]*)?>\s*(?:<summary(?:\s[^>]*)?>[\s\S]*?<\/summary>)?([\s\S]*?)<\/details>\s*$/i.exec(s);
 return clean(m?m[1]:s);
}
// Known line-level document wrappers may close with a balanced brace.
function bracePaper(lines,start,expected,partial){
 const first=/^\s*\{(note|letter|diary|display)(?=\s|\})\s*/i.exec(lines[start]??'');
 if(!first||expected&&first[1].toUpperCase()!==expected)return null;
 let balance=1;const pieces=[];
 for(let j=start;j<lines.length;j++){
  const line=j===start?lines[j].slice(first[0].length):lines[j];
  for(let k=0;k<line.length;k++){
   if(line[k]==='\\'&&(line[k+1]==='{'||line[k+1]==='}')){k++;continue}
   if(line[k]==='{')balance++;
   else if(line[k]==='}'&&--balance===0){
    if(line.slice(k+1).trim())return null;
    pieces.push(line.slice(0,k));return {name:first[1].toUpperCase(),text:pieces.join('\n'),end:j};
   }
  }
  pieces.push(line);
 }
 return partial?{name:first[1].toUpperCase(),text:pieces.join('\n'),end:lines.length-1}:null;
}
export function splitMessage(source,depth=0,partial=false){
 const s=String(source??'');
 // Bounded rich preview; preserve full raw text in raw mode.
 if(s.length>256000||depth>=4)return {parts:[{kind:'prose',text:s}],large:true};
 const parts=[];
 const re=/<mobile_header\b((?:"[^"]*"|'[^']*'|[^'">])*)\/\s*>|<(ru|en|statblock|sola_easel|letter|diary|note|reasoning|think)(?:\s[^>]*)?>([\s\S]*?)<\/\2\s*>|\[CURRENT POSES AND PHYSICAL CONTACT\]([\s\S]*?)\[\/CURRENT POSES AND PHYSICAL CONTACT\]/gi;
 function push(kind,text,extra={}){if(clean(text))parts.push({kind,text:clean(text),...extra})}
 function prose(text){
  // Recognize only exact known line-level transition tags, not ordinary brackets.
  const lines=displaySpaces(text).split(/\r?\n/);let buf=[],paper=null;
  const flush=()=>{push('prose',buf.join('\n'));buf=[]};
  for(let index=0;index<lines.length;index++){
   const line=lines[index],m=/^\s*\[([A-Z][A-Z ]{1,40})(?:\s*[-–—:]\s*([^\]]{0,500}))?\]\s*$/.exec(line);
   if(paper){if(m&&m[1].trim()===paper.name&&/^END$/i.test(m[2]||'')){push('paper',paper.lines.join('\n'),{label:paper.label});paper=null}else paper.lines.push(line);continue}
   const name=m?.[1].trim(),documentTag=['DIARY','LETTER','NOTE','DISPLAY'].includes(name)&&!/^END$/i.test(m?.[2]||'');
   let start=index;
   if(documentTag){start++;while(start<lines.length&&!lines[start].trim())start++}
   const doc=bracePaper(lines,start,documentTag?name:null,partial);
   if(doc){flush();push('paper',doc.text,{label:doc.name+(documentTag&&m[2]?' · '+m[2]:'')});index=doc.end;
    const endMarker=new RegExp('^\\s*\\['+doc.name+'\\s*[-–—:]\\s*END\\]\\s*
    if(['DIARY','LETTER','NOTE','DISPLAY'].includes(name)&&!/^END$/i.test(m[2]||'')){paper={name,label,lines:[],original:line};continue}
    push('transition',label);continue
   }
   buf.push(line);
  }
  if(paper){buf.push(paper.original,...paper.lines)}flush();
 }
 let end=0;
 for(const m of s.matchAll(re)){
  prose(s.slice(end,m.index));end=m.index+m[0].length;
  if(m[1]!==undefined){const fields=headerFields(m[1]);if(fields.length)parts.push({kind:'header',fields});else prose(m[0]);continue}
  if(m[4]!==undefined){push('stat',m[4],{label:'CURRENT POSES AND PHYSICAL CONTACT'});continue}
  const tag=m[2].toLowerCase(),body=m[3];
  if(tag==='ru'){for(const part of splitMessage(body,depth+1,partial).parts)parts.push(part)}
  else if(tag==='en')push('recap',recapText(body));
  else if(tag==='statblock'||tag==='sola_easel')push('stat',body,{label:tag==='sola_easel'?'SOLA EASEL':'SCENE STATE'});
  else if(tag==='think'||tag==='reasoning')push('reasoning',body);
  else push('paper',body,{label:tag.toUpperCase()});
 }
 prose(s.slice(end));return {parts,large:false};
}
// A deliberately small Markdown subset. AST contains only text and known formats.
export function inlineTokens(s){
 const out=[];let end=0;const re=/\x60([^\x60\n]+)\x60|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|_([^_\n]+)_|~~([^~\n]+)~~/g;
 for(const m of s.matchAll(re)){if(m.index>end)out.push({kind:'text',text:s.slice(end,m.index)});const n=m.slice(1).findIndex(x=>x!==undefined);out.push({kind:['code','strong','strong','em','em','del'][n],text:m[n+1]});end=m.index+m[0].length}
 if(end<s.length)out.push({kind:'text',text:s.slice(end)});return out;
}
export function markdownBlocks(s){
 const out=[];let fence=null,lines=[];
 function flush(){if(lines.length){out.push({kind:'paragraph',text:lines.join('\n')});lines=[]}}
 for(const l of displaySpaces(s).split(/\r?\n/)){
  if(/^\s*\x60{3}/.test(l)){if(fence){out.push({kind:'codeblock',text:fence.join('\n')});fence=null}else{flush();fence=[]}continue}
  if(fence){fence.push(l);continue}
  if(!l.trim()){flush();continue}
  const h=/^(#{1,4})\s+(.+)$/.exec(l),q=/^>\s?(.*)$/.exec(l),li=/^\s*([-*]|\d+\.)\s+(.+)$/.exec(l);
  if(h||q||li){flush();out.push(h?{kind:'heading',level:h[1].length,text:h[2]}:q?{kind:'quote',text:q[1]}:{kind:'list',marker:li[1],text:li[2]});continue}
  if(/^\s*(?:---+|\*\*\*+)\s*$/.test(l)){flush();out.push({kind:'rule',text:''});continue}
  lines.push(l);
 }
 if(fence)lines.push('\x60\x60\x60',...fence);flush();return out;
}

export function streamProjection(source){
 let s=String(source??'');if(s.length>256000)return s;
 const last=s.lastIndexOf('<'),end=s.lastIndexOf('>');
 if(last>end){const tail=s.slice(last);if(/^<\/?[a-z_]*$/i.test(tail)||/^<\/?(?:mobile_header|ru|en|statblock|sola_easel|letter|diary|note|reasoning|think|details|summary)\b[^>]*$/i.test(tail))s=s.slice(0,last)}
 const stack=[];for(const m of s.matchAll(/<(\/?)(ru|en|statblock|sola_easel|letter|diary|note|reasoning|think|details|summary)(?:\s[^>]*)?>/gi)){const tag=m[2].toLowerCase();if(m[1]){if(stack.at(-1)===tag)stack.pop()}else if(!m[0].endsWith('/>'))stack.push(tag)}
 if(stack.length>16)return s;
 if(/\[CURRENT POSES AND PHYSICAL CONTACT\]/i.test(s)&&!/\[\/CURRENT POSES AND PHYSICAL CONTACT\]/i.test(s))s+='\n[/CURRENT POSES AND PHYSICAL CONTACT]';
 for(const tag of stack.reverse())s+='</'+tag+'>';
 return s;
}
export function speechParts(s){
 const out=[];let end=0;
 // A complete Markdown span owns its contents: quotation marks inside an
 // italic thought must never split the span into separate dialogue blocks.
 // A quotation beginning outside a span still owns its inline formatting.
 const re=/(\x60[^\x60\n]*\x60|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~)|«[^»\n]+»|“[^”\n]+”|„[^“\n]+“|"[^"\n]+"/g;
 for(const hit of s.matchAll(re)){
  if(hit.index<end||hit[1]!==undefined)continue;
  if(hit.index>end)out.push({kind:'text',text:s.slice(end,hit.index)});
  const close=hit.index+hit[0].length,suffix=/^[\t \u00a0]*[,.!?;:…]+/u.exec(s.slice(close))?.[0]??'';out.push({kind:'speech',text:hit[0]+suffix});end=close+suffix.length;
 }
 if(end<s.length)out.push({kind:'text',text:s.slice(end)});
 return out;
}

export function recapInlineTokens(s){
 // Match on the visible text rather than individual Markdown tokens: a model
 // may bold the whole transition, just its label, or split the tag across styles.
 const tokens=inlineTokens(displaySpaces(s).replace(/<\/?q(?:\s[^>]*)?>/gi,''));
 let offset=0;const spans=tokens.map(t=>{const span={...t,start:offset,end:offset+t.text.length};offset=span.end;return span});
 const plain=tokens.map(t=>t.text).join(''),out=[];let end=0;
 function emit(from,to){for(const t of spans){if(t.end<=from)continue;if(t.start>=to)break;const text=plain.slice(Math.max(from,t.start),Math.min(to,t.end));if(text)out.push({kind:t.kind,text})}}
 for(const m of plain.matchAll(/\[[^\]\r\n]{1,550}\]|\([^()\r\n]{1,550}\)/g)){
  const body=m[0].slice(1,-1).trim();
  const label=body.split(/\s*[-–—:·]\s*/,1)[0].trim().toUpperCase().replace(/\s+/g,' ');
  const name=label.replace(/^(?:START|END) /,'').replace(/ (?:START|END)$/,'');
  if(!transitions.has(name)&&label!=='CORE ITEM')continue;
  if(spans.some(t=>t.kind==='code'&&t.start<m.index+m[0].length&&t.end>m.index))continue;
  emit(end,m.index);out.push({kind:'bracket',text:m[0]});end=m.index+m[0].length;
 }
 emit(end,plain.length);return out;
}


// Deliberately limited legacy inline HTML. No browser HTML parser, attributes
// or arbitrary CSS are passed through. Unknown markup remains literal text.
export function legacyStyles(source){
 const out={};
 const color=/^(?:#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(?:white|black|silver|gray|grey|ivory|transparent|red|gold|blue|green|purple|pink|orange|cyan|yellow|currentcolor))$/i;
 for(const part of String(source??'').slice(0,1024).split(';')){
  const i=part.indexOf(':');if(i<0)continue;const key=part.slice(0,i).trim().toLowerCase(),v=part.slice(i+1).trim();
  if(key==='color'&&color.test(v))out.color=v;
  if(key==='opacity'&&/^(?:0(?:\.\d{1,3})?|\.\d{1,3}|1(?:\.0{1,3})?)$/.test(v)&&Number(v)>=.2)out.opacity=v;
  if(key==='text-shadow'){
   const m=/^(-?\d{1,2}(?:\.\d{1,2})?(?:px)?)\s+(-?\d{1,2}(?:\.\d{1,2})?(?:px)?)\s+(\d{1,2}(?:\.\d{1,2})?(?:px)?)\s+(.+)$/i.exec(v);
   if(m&&color.test(m[4])&&m.slice(1,4).every(x=>Math.abs(parseFloat(x))<=12&&(/px$/i.test(x)||parseFloat(x)===0)))out.textShadow=v;
  }
  if(key==='font-style'&&/^(?:normal|italic)$/.test(v))out.fontStyle=v;
  if(key==='font-weight'&&/^(?:normal|bold|[1-7]00)$/.test(v))out.fontWeight=v;
  if(key==='text-decoration'&&/^(?:none|underline|line-through)$/.test(v))out.textDecoration=v;
 }
 return out;
}
export function legacyInlineTokens(source){
 const s=String(source??''),out=[];let end=0;
 const re=/\x60[^\x60\n]*\x60|<(?:br\s*\/?\s*|\/(?:span|b|strong|i|em|u|s|del|sub|sup|small|mark|q)\s*|(?:span|b|strong|i|em|u|s|del|sub|sup|small|mark|q)(?:\s+style\s*=\s*(?:"[^"]{0,1024}"|'[^']{0,1024}'))?\s*)>/gi;
 const stack=[];
 for(const m of s.matchAll(re)){
  if(m[0][0]==='\x60')continue;
  if(m.index>end)out.push({kind:'text',text:s.slice(end,m.index)});
  end=m.index+m[0].length;
  const tag=/^<(\/?)([a-z]+)/i.exec(m[0]),name=tag[2].toLowerCase();
  if(name==='br'){out.push({kind:'break'});continue}
  if(tag[1]){
   if(stack.at(-1)===name){stack.pop();out.push({kind:'close',name})}
   else out.push({kind:'text',text:m[0]});
   continue;
  }
  if(stack.length>=12){out.push({kind:'text',text:m[0]});continue}
  const style=/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[0]);
  stack.push(name);out.push({kind:'open',name,style:legacyStyles(style?.[1]??style?.[2])});
 }
 if(end<s.length)out.push({kind:'text',text:s.slice(end)});
 return out;
}

// Known technical blocks are excluded; unknown or malformed markup stays literal.
export function cleanCopy(source){
 const raw=String(source??'');
 const stripped=raw.replace(/<mobile_header\b(?:"[^"]*"|'[^']*'|[^'">])*\/\s*>/gi,'').replace(/<(en|statblock|sola_easel|reasoning|think)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>/gi,'').replace(/\[CURRENT POSES AND PHYSICAL CONTACT\][\s\S]*?\[\/CURRENT POSES AND PHYSICAL CONTACT\]/gi,'');
 const {parts}=splitMessage(stripped);return parts.filter(p=>p.kind==='prose'||p.kind==='paper'||p.kind==='transition').map(p=>p.kind==='transition'?'['+p.text+']':p.kind==='paper'?p.label+'\n'+p.text:p.text).join('\n\n').replace(/<\/?ru(?:\s[^>]*)?>/gi,'').trim();
}

/** Header-only dramatic interference. Match complete words / explicit stems; avoid matching ordinary "бой" inside "любой". */
export function headerGlitch(fields){
 if(!Array.isArray(fields))return false;
 const relevant=new Set(['weather','atmosphere','mood','emotion','emotional_state','state','tension','sensory_palette','senses','effect','effects','ambience','ambient','scene','status']);
 const words=/(?:^|[^\p{L}\p{N}])(?:глитч[а-яё]*|помех[а-яё]*|искажени[а-яё]*|сбой[а-яё]*|рассинхрон[а-яё]*|статика|статический\s+шум|мерцани[а-яё]*|стресс[а-яё]*|тревог[а-яё]*|тревож[а-яё]*|паник[а-яё]*|паническ[а-яё]*|шок[а-яё]*|ужас[а-яё]*|страх[а-яё]*|адреналин[а-яё]*|перегруз[а-яё]*|дезориентац[а-яё]*|диссоциац[а-яё]*|дереализац[а-яё]*|деперсонализац[а-яё]*|галлюцинац[а-яё]*|наваждени[а-яё]*|параной[а-яё]*|параноид[а-яё]*|срыв[а-яё]*|бой|боя|бою|боем|боев[а-яё]*|битв[а-яё]*|сражени[а-яё]*|схватк[а-яё]*|перестрелк[а-яё]*|обстрел[а-яё]*|взрыв[а-яё]*|засад[а-яё]*|погон[а-яё]*|нападени[а-яё]*|хаос[а-яё]*|агония|контузи[а-яё]*|лихорадк[а-яё]*|бред[а-яё]*|glitch(?:es|ing|y)?|interference|static|signal\s+loss|distortion|malfunction|flicker(?:ing)?|stress(?:ed|ful)?|anxiety|anxious|panic(?:ked|king)?|shock(?:ed)?|terror|horror|fear|adrenaline|overload|disorientation|disoriented|dissociation|derealization|depersonalization|hallucination[s]?|paranoia|paranoid|breakdown|combat|battle|fighting|fight|skirmish|gunfire|shootout|shelling|explosion[s]?|ambush|pursuit|attack[s]?|chaos|agony|concussion|delirium)(?=$|[^\p{L}\p{N}])/iu;
 return fields.some(pair=>Array.isArray(pair)&&relevant.has(String(pair[0]).toLowerCase())&&String(pair[1]??'').slice(0,1000).split(/[·;,\n]/u).some(part=>{const s=displaySpaces(part).trim();return !/^(?:без|нет|никак[а-яё]*|no|without|not|absence of)\s+/iu.test(s)&&words.test(s)}));
}

const originalHeaderPatterns={"embers":"embers|ash|ashes|sparks|flames|campfire|bonfire|inferno|burning|blaze|искры|искр|пепел|пепла|пламя|костер|костёр|костра|пожар|угли|углей|очаг[а-яё]*|камин[а-яё]*|жаровн[а-яё]*|угольк[а-яё]*|тлеющ[а-яё]*|зол[а-яё]*|hearth|fireplace|coals|glowing coals|smouldering|smoldering","petals":"sakura|cherry blossom|cherry blossoms|pink petals|сакур[а-я]+|лепестк[а-я]+ сакуры|лепестки|cherry blossom petals","leaves":"autumn leaves|fallen leaves|falling leaves|maple leaves|momiji|осенние листья|листопад|кленовые листья|момидзи|кленов[а-яё]* лист[а-яё]*|кл[её]нов[а-яё]* лист[а-яё]*|fall foliage","sun":"sunbeams|sunrays|golden rays|shafts of light|morning sun|sunlight|солнечные лучи|лучи солнца|солнечный свет|солнечно","fireflies":"fireflies|firefly|glowworms|светляч[а-я]+","frost":"frost|frosty|frosted|hoarfrost|rime|ice crystals|frost patterns|иней|инея|инеем|инее|изморозь|изморози|изморозью|морозные узоры|ледяные узоры","vhs":"vhs|retro film|film grain|old film|старая пл[её]нка|пл[её]ночное зерно|видеокассет[а-яё]*"};
const originalWeatherRegex=Object.fromEntries(Object.entries(originalHeaderPatterns).map(([k,v])=>[k,new RegExp('(?:^|[^\\p{L}\\p{N}])(?:'+v+')(?=$|[^\\p{L}\\p{N}])','iu')]));
export function headerEffect(fields){
 const relevant=new Set(['weather','atmosphere','location','ambience','ambient','sensory_palette','senses','effect','effects']);
 const values=fields.filter(([k])=>relevant.has(k.toLowerCase())).flatMap(([,v])=>displaySpaces(v).split(/[·;,\n]/u)).map(v=>v.trim()).filter(v=>! /^(?:без|нет|no|without|not)\s+/iu.test(v));
 const weather=headerWeather(fields.find(([k])=>k.toLowerCase()==='weather')?.[1]);
 const matches=k=>values.some(v=>originalWeatherRegex[k].test(v));
 // A hearth inside the scene takes priority over generic outside weather.
 if(matches('embers')&&!values.some(v=>/огонь погас|кост[её]р потух|fire went out|flames died|extinguished/iu.test(v)))return 'embers';
 if(matches('frost')&&!values.some(v=>/иней растаял|иней исчез|frost melted|frost vanished/iu.test(v)))return 'frost';
 for(const k of ['leaves','petals','fireflies','sun','vhs'])if(matches(k))return k;
 if(values.some(headerStarfall))return 'starfall';
 return weather;
}
export function headerDisplayField(key,value){const k=key.toLowerCase();if(k==='inside'||k==='indoor')return 'I: '+value;if(k==='outside'||k==='outdoor')return 'O: '+value;if(k==='atmosphere'||['location','time','date','weather'].includes(k))return value;return key+' · '+value}
,'i');if(endMarker.test(lines[index+1]??''))index++;continue}
   if(m&&transitions.has(m[1].trim())){
    flush();const name=m[1].trim(),label=name+(m[2]?' · '+m[2]:'');
    if(['DIARY','LETTER','NOTE','DISPLAY'].includes(name)&&!/^END$/i.test(m[2]||'')){paper={name,label,lines:[],original:line};continue}
    push('transition',label);continue
   }
   buf.push(line);
  }
  if(paper){buf.push(paper.original,...paper.lines)}flush();
 }
 let end=0;
 for(const m of s.matchAll(re)){
  prose(s.slice(end,m.index));end=m.index+m[0].length;
  if(m[1]!==undefined){const fields=headerFields(m[1]);if(fields.length)parts.push({kind:'header',fields});else prose(m[0]);continue}
  if(m[4]!==undefined){push('stat',m[4],{label:'CURRENT POSES AND PHYSICAL CONTACT'});continue}
  const tag=m[2].toLowerCase(),body=m[3];
  if(tag==='ru'){for(const part of splitMessage(body,depth+1).parts)parts.push(part)}
  else if(tag==='en')push('recap',recapText(body));
  else if(tag==='statblock'||tag==='sola_easel')push('stat',body,{label:tag==='sola_easel'?'SOLA EASEL':'SCENE STATE'});
  else if(tag==='think'||tag==='reasoning')push('reasoning',body);
  else push('paper',body,{label:tag.toUpperCase()});
 }
 prose(s.slice(end));return {parts,large:false};
}
// A deliberately small Markdown subset. AST contains only text and known formats.
export function inlineTokens(s){
 const out=[];let end=0;const re=/\x60([^\x60\n]+)\x60|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*|_([^_\n]+)_|~~([^~\n]+)~~/g;
 for(const m of s.matchAll(re)){if(m.index>end)out.push({kind:'text',text:s.slice(end,m.index)});const n=m.slice(1).findIndex(x=>x!==undefined);out.push({kind:['code','strong','strong','em','em','del'][n],text:m[n+1]});end=m.index+m[0].length}
 if(end<s.length)out.push({kind:'text',text:s.slice(end)});return out;
}
export function markdownBlocks(s){
 const out=[];let fence=null,lines=[];
 function flush(){if(lines.length){out.push({kind:'paragraph',text:lines.join('\n')});lines=[]}}
 for(const l of displaySpaces(s).split(/\r?\n/)){
  if(/^\s*\x60{3}/.test(l)){if(fence){out.push({kind:'codeblock',text:fence.join('\n')});fence=null}else{flush();fence=[]}continue}
  if(fence){fence.push(l);continue}
  if(!l.trim()){flush();continue}
  const h=/^(#{1,4})\s+(.+)$/.exec(l),q=/^>\s?(.*)$/.exec(l),li=/^\s*([-*]|\d+\.)\s+(.+)$/.exec(l);
  if(h||q||li){flush();out.push(h?{kind:'heading',level:h[1].length,text:h[2]}:q?{kind:'quote',text:q[1]}:{kind:'list',marker:li[1],text:li[2]});continue}
  if(/^\s*(?:---+|\*\*\*+)\s*$/.test(l)){flush();out.push({kind:'rule',text:''});continue}
  lines.push(l);
 }
 if(fence)lines.push('\x60\x60\x60',...fence);flush();return out;
}

export function streamProjection(source){
 let s=String(source??'');if(s.length>256000)return s;
 const last=s.lastIndexOf('<'),end=s.lastIndexOf('>');
 if(last>end){const tail=s.slice(last);if(/^<\/?[a-z_]*$/i.test(tail)||/^<\/?(?:mobile_header|ru|en|statblock|sola_easel|letter|diary|note|reasoning|think|details|summary)\b[^>]*$/i.test(tail))s=s.slice(0,last)}
 const stack=[];for(const m of s.matchAll(/<(\/?)(ru|en|statblock|sola_easel|letter|diary|note|reasoning|think|details|summary)(?:\s[^>]*)?>/gi)){const tag=m[2].toLowerCase();if(m[1]){if(stack.at(-1)===tag)stack.pop()}else if(!m[0].endsWith('/>'))stack.push(tag)}
 if(stack.length>16)return s;
 if(/\[CURRENT POSES AND PHYSICAL CONTACT\]/i.test(s)&&!/\[\/CURRENT POSES AND PHYSICAL CONTACT\]/i.test(s))s+='\n[/CURRENT POSES AND PHYSICAL CONTACT]';
 for(const tag of stack.reverse())s+='</'+tag+'>';
 return s;
}
export function speechParts(s){
 const out=[];let end=0;
 // A complete Markdown span owns its contents: quotation marks inside an
 // italic thought must never split the span into separate dialogue blocks.
 // A quotation beginning outside a span still owns its inline formatting.
 const re=/(\x60[^\x60\n]*\x60|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|~~[^~\n]+~~)|«[^»\n]+»|“[^”\n]+”|„[^“\n]+“|"[^"\n]+"/g;
 for(const hit of s.matchAll(re)){
  if(hit.index<end||hit[1]!==undefined)continue;
  if(hit.index>end)out.push({kind:'text',text:s.slice(end,hit.index)});
  const close=hit.index+hit[0].length,suffix=/^[\t \u00a0]*[,.!?;:…]+/u.exec(s.slice(close))?.[0]??'';out.push({kind:'speech',text:hit[0]+suffix});end=close+suffix.length;
 }
 if(end<s.length)out.push({kind:'text',text:s.slice(end)});
 return out;
}

export function recapInlineTokens(s){
 // Match on the visible text rather than individual Markdown tokens: a model
 // may bold the whole transition, just its label, or split the tag across styles.
 const tokens=inlineTokens(displaySpaces(s).replace(/<\/?q(?:\s[^>]*)?>/gi,''));
 let offset=0;const spans=tokens.map(t=>{const span={...t,start:offset,end:offset+t.text.length};offset=span.end;return span});
 const plain=tokens.map(t=>t.text).join(''),out=[];let end=0;
 function emit(from,to){for(const t of spans){if(t.end<=from)continue;if(t.start>=to)break;const text=plain.slice(Math.max(from,t.start),Math.min(to,t.end));if(text)out.push({kind:t.kind,text})}}
 for(const m of plain.matchAll(/\[[^\]\r\n]{1,550}\]|\([^()\r\n]{1,550}\)/g)){
  const body=m[0].slice(1,-1).trim();
  const label=body.split(/\s*[-–—:·]\s*/,1)[0].trim().toUpperCase().replace(/\s+/g,' ');
  const name=label.replace(/^(?:START|END) /,'').replace(/ (?:START|END)$/,'');
  if(!transitions.has(name)&&label!=='CORE ITEM')continue;
  if(spans.some(t=>t.kind==='code'&&t.start<m.index+m[0].length&&t.end>m.index))continue;
  emit(end,m.index);out.push({kind:'bracket',text:m[0]});end=m.index+m[0].length;
 }
 emit(end,plain.length);return out;
}


// Deliberately limited legacy inline HTML. No browser HTML parser, attributes
// or arbitrary CSS are passed through. Unknown markup remains literal text.
export function legacyStyles(source){
 const out={};
 const color=/^(?:#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|(?:white|black|silver|gray|grey|ivory|transparent|red|gold|blue|green|purple|pink|orange|cyan|yellow|currentcolor))$/i;
 for(const part of String(source??'').slice(0,1024).split(';')){
  const i=part.indexOf(':');if(i<0)continue;const key=part.slice(0,i).trim().toLowerCase(),v=part.slice(i+1).trim();
  if(key==='color'&&color.test(v))out.color=v;
  if(key==='opacity'&&/^(?:0(?:\.\d{1,3})?|\.\d{1,3}|1(?:\.0{1,3})?)$/.test(v)&&Number(v)>=.2)out.opacity=v;
  if(key==='text-shadow'){
   const m=/^(-?\d{1,2}(?:\.\d{1,2})?(?:px)?)\s+(-?\d{1,2}(?:\.\d{1,2})?(?:px)?)\s+(\d{1,2}(?:\.\d{1,2})?(?:px)?)\s+(.+)$/i.exec(v);
   if(m&&color.test(m[4])&&m.slice(1,4).every(x=>Math.abs(parseFloat(x))<=12&&(/px$/i.test(x)||parseFloat(x)===0)))out.textShadow=v;
  }
  if(key==='font-style'&&/^(?:normal|italic)$/.test(v))out.fontStyle=v;
  if(key==='font-weight'&&/^(?:normal|bold|[1-7]00)$/.test(v))out.fontWeight=v;
  if(key==='text-decoration'&&/^(?:none|underline|line-through)$/.test(v))out.textDecoration=v;
 }
 return out;
}
export function legacyInlineTokens(source){
 const s=String(source??''),out=[];let end=0;
 const re=/\x60[^\x60\n]*\x60|<(?:br\s*\/?\s*|\/(?:span|b|strong|i|em|u|s|del|sub|sup|small|mark|q)\s*|(?:span|b|strong|i|em|u|s|del|sub|sup|small|mark|q)(?:\s+style\s*=\s*(?:"[^"]{0,1024}"|'[^']{0,1024}'))?\s*)>/gi;
 const stack=[];
 for(const m of s.matchAll(re)){
  if(m[0][0]==='\x60')continue;
  if(m.index>end)out.push({kind:'text',text:s.slice(end,m.index)});
  end=m.index+m[0].length;
  const tag=/^<(\/?)([a-z]+)/i.exec(m[0]),name=tag[2].toLowerCase();
  if(name==='br'){out.push({kind:'break'});continue}
  if(tag[1]){
   if(stack.at(-1)===name){stack.pop();out.push({kind:'close',name})}
   else out.push({kind:'text',text:m[0]});
   continue;
  }
  if(stack.length>=12){out.push({kind:'text',text:m[0]});continue}
  const style=/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[0]);
  stack.push(name);out.push({kind:'open',name,style:legacyStyles(style?.[1]??style?.[2])});
 }
 if(end<s.length)out.push({kind:'text',text:s.slice(end)});
 return out;
}

// Known technical blocks are excluded; unknown or malformed markup stays literal.
export function cleanCopy(source){
 const raw=String(source??'');
 const stripped=raw.replace(/<mobile_header\b(?:"[^"]*"|'[^']*'|[^'">])*\/\s*>/gi,'').replace(/<(en|statblock|sola_easel|reasoning|think)(?:\s[^>]*)?>[\s\S]*?<\/\1\s*>/gi,'').replace(/\[CURRENT POSES AND PHYSICAL CONTACT\][\s\S]*?\[\/CURRENT POSES AND PHYSICAL CONTACT\]/gi,'');
 const {parts}=splitMessage(stripped);return parts.filter(p=>p.kind==='prose'||p.kind==='paper'||p.kind==='transition').map(p=>p.kind==='transition'?'['+p.text+']':p.kind==='paper'?p.label+'\n'+p.text:p.text).join('\n\n').replace(/<\/?ru(?:\s[^>]*)?>/gi,'').trim();
}

/** Header-only dramatic interference. Match complete words / explicit stems; avoid matching ordinary "бой" inside "любой". */
export function headerGlitch(fields){
 if(!Array.isArray(fields))return false;
 const relevant=new Set(['weather','atmosphere','mood','emotion','emotional_state','state','tension','sensory_palette','senses','effect','effects','ambience','ambient','scene','status']);
 const words=/(?:^|[^\p{L}\p{N}])(?:глитч[а-яё]*|помех[а-яё]*|искажени[а-яё]*|сбой[а-яё]*|рассинхрон[а-яё]*|статика|статический\s+шум|мерцани[а-яё]*|стресс[а-яё]*|тревог[а-яё]*|тревож[а-яё]*|паник[а-яё]*|паническ[а-яё]*|шок[а-яё]*|ужас[а-яё]*|страх[а-яё]*|адреналин[а-яё]*|перегруз[а-яё]*|дезориентац[а-яё]*|диссоциац[а-яё]*|дереализац[а-яё]*|деперсонализац[а-яё]*|галлюцинац[а-яё]*|наваждени[а-яё]*|параной[а-яё]*|параноид[а-яё]*|срыв[а-яё]*|бой|боя|бою|боем|боев[а-яё]*|битв[а-яё]*|сражени[а-яё]*|схватк[а-яё]*|перестрелк[а-яё]*|обстрел[а-яё]*|взрыв[а-яё]*|засад[а-яё]*|погон[а-яё]*|нападени[а-яё]*|хаос[а-яё]*|агония|контузи[а-яё]*|лихорадк[а-яё]*|бред[а-яё]*|glitch(?:es|ing|y)?|interference|static|signal\s+loss|distortion|malfunction|flicker(?:ing)?|stress(?:ed|ful)?|anxiety|anxious|panic(?:ked|king)?|shock(?:ed)?|terror|horror|fear|adrenaline|overload|disorientation|disoriented|dissociation|derealization|depersonalization|hallucination[s]?|paranoia|paranoid|breakdown|combat|battle|fighting|fight|skirmish|gunfire|shootout|shelling|explosion[s]?|ambush|pursuit|attack[s]?|chaos|agony|concussion|delirium)(?=$|[^\p{L}\p{N}])/iu;
 return fields.some(pair=>Array.isArray(pair)&&relevant.has(String(pair[0]).toLowerCase())&&String(pair[1]??'').slice(0,1000).split(/[·;,\n]/u).some(part=>{const s=displaySpaces(part).trim();return !/^(?:без|нет|никак[а-яё]*|no|without|not|absence of)\s+/iu.test(s)&&words.test(s)}));
}

const originalHeaderPatterns={"embers":"embers|ash|ashes|sparks|flames|campfire|bonfire|inferno|burning|blaze|искры|искр|пепел|пепла|пламя|костер|костёр|костра|пожар|угли|углей|очаг[а-яё]*|камин[а-яё]*|жаровн[а-яё]*|угольк[а-яё]*|тлеющ[а-яё]*|зол[а-яё]*|hearth|fireplace|coals|glowing coals|smouldering|smoldering","petals":"sakura|cherry blossom|cherry blossoms|pink petals|сакур[а-я]+|лепестк[а-я]+ сакуры|лепестки|cherry blossom petals","leaves":"autumn leaves|fallen leaves|falling leaves|maple leaves|momiji|осенние листья|листопад|кленовые листья|момидзи|кленов[а-яё]* лист[а-яё]*|кл[её]нов[а-яё]* лист[а-яё]*|fall foliage","sun":"sunbeams|sunrays|golden rays|shafts of light|morning sun|sunlight|солнечные лучи|лучи солнца|солнечный свет|солнечно","fireflies":"fireflies|firefly|glowworms|светляч[а-я]+","frost":"frost|frosty|frosted|hoarfrost|rime|ice crystals|frost patterns|иней|инея|инеем|инее|изморозь|изморози|изморозью|морозные узоры|ледяные узоры","vhs":"vhs|retro film|film grain|old film|старая пл[её]нка|пл[её]ночное зерно|видеокассет[а-яё]*"};
const originalWeatherRegex=Object.fromEntries(Object.entries(originalHeaderPatterns).map(([k,v])=>[k,new RegExp('(?:^|[^\\p{L}\\p{N}])(?:'+v+')(?=$|[^\\p{L}\\p{N}])','iu')]));
export function headerEffect(fields){
 const relevant=new Set(['weather','atmosphere','location','ambience','ambient','sensory_palette','senses','effect','effects']);
 const values=fields.filter(([k])=>relevant.has(k.toLowerCase())).flatMap(([,v])=>displaySpaces(v).split(/[·;,\n]/u)).map(v=>v.trim()).filter(v=>! /^(?:без|нет|no|without|not)\s+/iu.test(v));
 const weather=headerWeather(fields.find(([k])=>k.toLowerCase()==='weather')?.[1]);
 const matches=k=>values.some(v=>originalWeatherRegex[k].test(v));
 // A hearth inside the scene takes priority over generic outside weather.
 if(matches('embers')&&!values.some(v=>/огонь погас|кост[её]р потух|fire went out|flames died|extinguished/iu.test(v)))return 'embers';
 if(matches('frost')&&!values.some(v=>/иней растаял|иней исчез|frost melted|frost vanished/iu.test(v)))return 'frost';
 for(const k of ['leaves','petals','fireflies','sun','vhs'])if(matches(k))return k;
 if(values.some(headerStarfall))return 'starfall';
 return weather;
}
export function headerDisplayField(key,value){const k=key.toLowerCase();if(k==='inside'||k==='indoor')return 'I: '+value;if(k==='outside'||k==='outdoor')return 'O: '+value;if(k==='atmosphere'||['location','time','date','weather'].includes(k))return value;return key+' · '+value}
