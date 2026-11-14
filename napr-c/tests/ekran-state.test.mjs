import {test} from 'node:test';
import assert from 'node:assert/strict';
import {leadingChoice} from '../src/zal/status.mjs';
const choices=[['type2','Type 2'],['unknown','Unknown']];
test('majority follows counts, ties follow question order, empty votes use default',()=>{
 assert.equal(leadingChoice(choices,{unknown:8,type2:2}),'unknown');
 assert.equal(leadingChoice(choices,{unknown:8,type2:8}),'type2');
 assert.equal(leadingChoice(choices,{}),'type2');
 assert.equal(leadingChoice([],{}),'michel');
});
