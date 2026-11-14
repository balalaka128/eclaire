/** Obstacles are relative to the lane; reserve 16px for the small walking sway. */
export function walkLimit(width,bodyWidth,top,bottom,obstacles) {
 let limit=Math.max(0,width-bodyWidth);
 for(const box of obstacles)if(box.bottom>top-12&&box.top<bottom+12)limit=Math.min(limit,box.left-bodyWidth-16);
 return Math.max(0,limit);
}
