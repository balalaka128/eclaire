import assert from 'node:assert/strict';

export async function checkHeadingSpaces(page, selector) {
 await page.evaluate(()=>document.fonts.ready);
 const spaces=await page.locator(selector).evaluateAll(elements=>elements.flatMap(el=>{
  const measurements=[],walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const node=walker.currentNode;
   if(node.parentElement.closest('[lang="en"]'))continue;
   for(const match of node.textContent.matchAll(/[?!:;]/g)){
    const at=match.index;if(!at)continue;
    const range=document.createRange();range.setStart(node,at-1);range.setEnd(node,at);
    const rect=range.getBoundingClientRect();if(!rect.height)continue;
    measurements.push({sign:match[0],space:node.textContent[at-1],width:rect.width,fontSize:parseFloat(getComputedStyle(node.parentElement).fontSize)});
   }
  }
  return measurements;
 }));
 assert.ok(spaces.some(s=>s.sign==='?'),'A real heading with a question mark was measured');
 for(const space of spaces){
  assert.equal(space.space,'\u00a0','French punctuation uses a supported non-breaking space');
  // Positive alone is too weak: the old Chromium gap was just 0.084 em.
  assert.ok(space.width>=space.fontSize*.15,`Visible space before ${space.sign}: ${space.width}px at ${space.fontSize}px`);
 }
 return spaces;
}

export async function checkCardTypes(page, selector='.study-type') {
 const labels=await page.locator(selector).allTextContents();
 assert.ok(labels.length,'Study type captions are present');
 for(const label of labels)assert.doesNotMatch(label,/\.\s*·/,'No full stop immediately before the placebo separator');
 return labels;
}
