// Serializable browser-side check; mobile pages may scroll vertically.
export function hallGeometry(){
 const issues=[];
 if(document.querySelector('.michel-lane,img[src*="/michel/"],image[href*="/michel/"]'))issues.push('Michel present');
 const selectors=['.qr-code','[data-connected]','[data-chosen]'];
 const boxes=selectors.map(selector=>{
  const el=document.querySelector(selector),r=el.getBoundingClientRect();
  if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')issues.push(selector+' hidden');
  if(r.left<0||r.right>innerWidth+.5||(innerWidth>760&&(r.top<0||r.bottom>innerHeight+.5)))issues.push(selector+' outside');
  if(r.top>=0&&r.bottom<=innerHeight&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push(selector+' covered');
  return {selector,...r.toJSON()};
 });
 const content=document.querySelector('.hall-content').getBoundingClientRect();
 for(const r of boxes)if(Math.min(r.right,content.right)>Math.max(r.left,content.left)+1&&Math.min(r.bottom,content.bottom)>Math.max(r.top,content.top)+1)issues.push(r.selector+' overlaps content');
 if(document.documentElement.scrollWidth>innerWidth)issues.push('horizontal overflow');
 return {stage:document.querySelector('.hall').dataset.stage,boxes,issues};
}
