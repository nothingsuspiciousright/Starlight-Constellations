// Estimates of disjoint transformations in the assembled prompt.
// Covered rows are absent from allocated recap/regex totals. Unknown archive
// savings must never be presented as zero or silently added as a known value.
export function contextSavings(s){
 if(!s)return null;
 const a=s.allocated;
 if(!Number.isFinite(a?.recap)||!Number.isFinite(a?.regex))return null;
 if(s.archive&&!Number.isFinite(s.archive.estimated))return null;
 return a.recap+a.regex+(s.archive?.estimated??0);
}
