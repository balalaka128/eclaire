import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walkLimit} from '../src/zal/motion-layout.mjs';
test('walks beneath a clear status column, stops before an occupied one',()=>{
 assert.equal(walkLimit(1300,240,650,910,[{left:1000,top:100,bottom:620}]),1060);
 assert.equal(walkLimit(1300,240,600,860,[{left:1000,top:100,bottom:620}]),744);
 assert.equal(walkLimit(350,138,100,252,[]),212);
});
