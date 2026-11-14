import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyText} from '../src/rules.mjs';
test('breathing distress takes priority over treatment language',()=>{
 for(const text of ['Je ne peux pas respirer','Je ne peux plus respirer','Je ne peux plus respirer, dois-je changer mon traitement ?',"Je n'arrive plus à respirer",'je ne respire plus','Je veux en finir et arrêter mon traitement'])assert.equal(classifyText(text),'urgent',text);
 assert.equal(classifyText('Puis-je changer mon traitement ?'),'treatment');
});
