export function prefixHeights(heights){const p=new Float64Array(heights.length+1);for(let i=0;i<heights.length;i++)p[i+1]=p[i]+heights[i];return p}

export function rowAt(prefix,y){if(prefix.length<=1)return 0;let l=0,r=prefix.length-1;while(l+1<r){const m=(l+r)>>>1;if(prefix[m]<=y)l=m;else r=m}return l}

export function windowFor(prefix,top,viewport,overscan=900,cap=40){const n=prefix.length-1;if(n<=0)return [0,0];const anchor=rowAt(prefix,Math.max(0,top));let start=rowAt(prefix,Math.max(0,top-overscan));let end=Math.min(n,rowAt(prefix,top+viewport+overscan)+1);if(end-start>cap){start=Math.max(start,anchor-Math.floor(cap/4));end=Math.min(n,start+cap)}return [start,end]}

export function storyText(text,mode){const s=String(text??"");if(mode==="raw")return s;const ru=[...s.matchAll(/<ru(?:\s[^>]*)?>([\s\S]*?)<\/ru>/gi)];return (ru.length?ru.map(x=>x[1]).join("\n\n"):s.replace(/<en(?:\s[^>]*)?>[\s\S]*?<\/en>/gi,"").replace(/<mobile_header\b[^>]*\/>/gi,"")).trim()}

export function parseMessage(raw,id){const m=JSON.parse(raw);if(!m||typeof m!=="object"||Array.isArray(m))throw Error("Invalid message "+(id+1));const swipes=Array.isArray(m.swipes)?m.swipes.filter(v=>typeof v==="string"):[];const chosen=Number.isInteger(m.swipe_id)?m.swipe_id:0;return {id,name:String(m.name??(m.is_user?"You":"Narrator")),role:m.is_user?"user":m.is_system?"system":"assistant",date:String(m.send_date??""),text:String(m.mes??""),swipes,chosen}}
