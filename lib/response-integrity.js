// Content-free observations only. No validation, repair, provider calls or retry.
export function responseShape(value){
 if(typeof value!=='string')return null;
 return {chars:value.length,header:/<mobile_header\b/i.test(value),ruOpen:value.includes('<ru>'),ruClose:value.includes('</ru>'),poseOpen:value.includes('[CURRENT POSES AND PHYSICAL CONTACT]'),poseClose:value.includes('[/CURRENT POSES AND PHYSICAL CONTACT]'),recapOpen:value.includes('<en>'),recapClose:value.includes('</en>'),detailsClose:value.includes('</details>')};
}
