import {mkdir} from 'node:fs/promises';
// Keep test artifacts outside the source tree when the caller supplies a workspace.
if(process.env.ECLAIRE_TEST_OUTPUT){
 await mkdir(process.env.ECLAIRE_TEST_OUTPUT,{recursive:true});
 process.chdir(process.env.ECLAIRE_TEST_OUTPUT);
}
await mkdir('.tmp',{recursive:true});
await mkdir('video',{recursive:true});
