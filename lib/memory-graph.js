// Canonical graph over the *already source-verified active projection*.
// This is a retrieval structure, never a source of new facts or permissions.
const unique=xs=>[...new Set(xs)];
export function memoryGraph(records,links){
 const nodes=new Map(records.map(r=>[r.id,r]));
 const holders=new Map(),unknown=new Set(),adjacency=new Map();
 for(const r of records){
  if(!r.f.hidden)continue;
  const known=Array.isArray(r.f.knows)?r.f.knows:[];
  if(!known.length)unknown.add(r.id);
  for(const n of unique(known)){if(!holders.has(n))holders.set(n,new Set());holders.get(n).add(r.id)}
 }
 const edges=[];
 for(const l of links){
  const ids=unique([l.from,l.to,l.evidence]);
  if(!ids.every(id=>nodes.has(id)))continue;
  const edge={...l,hidden:ids.some(id=>nodes.get(id).f.hidden||nodes.get(id).f.knows?.length),ids};
  edges.push(edge);
  for(const id of ids){if(!adjacency.has(id))adjacency.set(id,[]);adjacency.get(id).push(edge)}
 }
 return {nodes,edges,holders,unknown,adjacency};
}
export function renderReviewedLink(l){
 return 'REVIEWED LINK '+l.kind+' · '+l.from+' → '+l.to+' · evidence '+l.evidence+(l.hidden?' · HIDDEN · obey individual record permissions; not a new disclosure':'')+' · narrative relation only; never infer knowledge transfer or change the current timeline';
}
const ordinary=r=>{const f=r.f;return f.kind==='genesis'&&f.scope==='current'&&f.hidden===false&&!f.knows?.length&&!f.unconfirmedKnows?.length&&!f.permissionProof?.length&&!f.uncertainty&&!f.sourceMode&&!f.sourceBasis&&!f.slot&&!f.due&&!f.lifecycle&&!f.historyOnly&&['event','object','location','other'].includes(f.category)};
// Connected components include evidence endpoints too. A protected edge
// anywhere in a component pins the whole component. Optional groups are
// indivisible, and never cross knowledge or temporal boundaries.
export function planGraphRecall(graph,{protectedIds=new Set(),maxNodes=8,maxEdges=12}={}){
 const groups=[],groupedIds=new Set(),groupedLinks=new Set(),seen=new Set();
 let pinnedComponents=0,oversizedComponents=0;
 for(const root of graph.adjacency.keys()){
  if(seen.has(root))continue;
  const stack=[root],ids=new Set(),edges=new Set();
  while(stack.length){
   const id=stack.pop();if(seen.has(id))continue;seen.add(id);ids.add(id);
   for(const e of graph.adjacency.get(id)??[]){
    edges.add(e);for(const next of e.ids)if(!seen.has(next))stack.push(next);
   }
  }
  if([...ids].some(id=>protectedIds.has(id)||!ordinary(graph.nodes.get(id)))||[...edges].some(e=>e.hidden||!['related','causes'].includes(e.kind))){pinnedComponents++;continue}
  if(ids.size>maxNodes||edges.size>maxEdges){oversizedComponents++;continue}
  const members=[...ids].map(id=>graph.nodes.get(id)).sort((a,b)=>a.index-b.index||String(a.id).localeCompare(String(b.id)));
  const relations=[...edges];
  const id='graph:'+String([...ids].sort()[0]);
  const line=['[REVIEWED EVENT CHAIN · historical context, not new inference]',...members.map(r=>r.line),...relations.map(renderReviewedLink),'[/REVIEWED EVENT CHAIN]'].join('\n');
  groups.push({id,index:Math.max(...members.map(r=>r.index)),line,f:{category:'event',text:members.map(r=>r.f.text).join('\n')},members:members.map(r=>r.id),edgeIds:relations.map(e=>e.id)});
  for(const n of ids)groupedIds.add(n);
  for(const e of relations)groupedLinks.add(e.id);
 }
 return {groups,groupedIds,groupedLinks,diagnostics:{nodes:graph.nodes.size,edges:graph.edges.length,explicitHolders:graph.holders.size,unknownAudience:graph.unknown.size,eligibleGroups:groups.length,contextualNodes:groupedIds.size,contextualEdges:groupedLinks.size,pinnedComponents,oversizedComponents}};
}
