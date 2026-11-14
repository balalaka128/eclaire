// Run only after deploy.sh reports READY and the production browser check passes.
import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
const id=process.argv[2];
if(!/^dpl_[a-zA-Z0-9]+$/.test(id||''))throw Error('Expected a Vercel deployment id');
const token=(await readFile(`${homedir()}/.config/vercel/api_key`,'utf8')).trim();
const response=await fetch(`https://api.vercel.com/v2/deployments/${id}/aliases`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({alias:'eclaire-recherche.vercel.app'})});
if(!response.ok)throw Error(`Vercel alias: HTTP ${response.status}`);
console.log(JSON.stringify({deployment:id,alias:'eclaire-recherche.vercel.app',status:response.status}));
