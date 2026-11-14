import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
test('preview packaging omits the production target and returns the deployment URL',async()=>{
 execFileSync('bash',['-n','deploy.sh']);
 const directory=await mkdtemp(join(tmpdir(),'eclaire-deploy-test-'));
 try{
  const script=await readFile('deploy.sh','utf8');
  const helper=script.match(/<<'NODE'\n([\s\S]*?)\nNODE/)[1];
  const helperPath=join(directory,'helper.cjs');await writeFile(helperPath,helper);
  const dist=join(directory,'dist');await mkdir(dist);await writeFile(join(dist,'index.html'),'<html></html>');
  const project=resolve('.');
  execFileSync('node',[helperPath,'build',dist,directory,project,'preview']);
  let body=JSON.parse(await readFile(join(directory,'body.json')));
  assert.equal(Object.hasOwn(body,'target'),false);
  for(const file of ['dist/index.html','api/votes.js','server/vote-store.js','package.json','vercel.json'])assert.ok(body.files.some(item=>item.file===file));
  assert.equal(body.projectSettings.outputDirectory,'dist');
  execFileSync('node',[helperPath,'build',dist,directory,project,'production']);
  body=JSON.parse(await readFile(join(directory,'body.json')));assert.equal(body.target,'production');
  const response=join(directory,'response.json');await writeFile(response,JSON.stringify({url:'preview-123.vercel.app',alias:['production.vercel.app']}));
  assert.equal(execFileSync('node',[helperPath,'url',response,'preview'],{encoding:'utf8'}).trim(),'https://preview-123.vercel.app');
  for(const flags of [['--preview','--dry-run'],['--dry-run','--preview']]){
   const result=execFileSync('bash',['deploy.sh',...flags,dist],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
   assert.match(result,/токен не читался/);
  }
 }finally{await rm(directory,{recursive:true,force:true});}
});
