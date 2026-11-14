export async function renderProductCards(host:HTMLElement,ids:string[],options:{diagnosis?:string;who?:'me'|'close';age?:string;city?:string;questions?:string[]}={}) {
  const product=await import('./main');
  await product.renderProductCards(host,ids,options);
}
