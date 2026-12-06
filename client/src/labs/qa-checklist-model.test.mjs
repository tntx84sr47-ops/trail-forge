import test from 'node:test';
import assert from 'node:assert/strict';
import {QA_ITEMS,normalizeQa,qaSummary,qaReport,qaMarkdown} from './qa-checklist-model.mjs';
test('24 distinct playable checks cover the main game and recent Action-hold repair',()=>{
 assert.equal(QA_ITEMS.length,24);
 assert.equal(new Set(QA_ITEMS.map(x=>x[0])).size,QA_ITEMS.length);
 for(const name of ['action','tapclose','firsttap','forest','multiplayer','stability'])assert.ok(QA_ITEMS.some(x=>x[0]===name));
});
test('invalid status values never become passes and empty means untested',()=>{
 const state=normalizeQa({checks:{boot:'pass',save:'anything',move:'fail'}});
 assert.equal(state.checks.boot,'pass');
 assert.equal(state.checks.save,'todo');
 assert.equal(state.checks.move,'fail');
 assert.deepEqual(qaSummary(state),{pass:1,fail:1,na:0,todo:22,total:24,checked:2});
});
test('unexpected incidents are validated, bounded and report remains user-controlled',()=>{
 const state=normalizeQa({checks:{hud:'na'},unexpected:[{title:'Problem',actual:'No buttons',severity:'blocker',steps:'Open'}],notes:'observe'});
 const report=qaReport(state,{build:'a'.repeat(100),platform:'Mac M2',viewport:'1440x900@2',quality:'medium'});
 assert.equal(report.schema,'TF-QA-1');assert.equal(report.build.length,40);
 assert.equal(report.summary.na,1);assert.equal(report.unexpected.length,1);
 assert.ok(qaMarkdown(report).includes('[—] Интерфейс'));
 assert.ok(qaMarkdown(report).includes('Problem'));
 assert.ok(!JSON.stringify(report).includes('userAgent'));
});
test('prototype polluted or malformed objects are normalized safely',()=>{
 const state=normalizeQa({checks:null,unexpected:[null,'bad',{title:''},{title:'Bug',severity:'bogus'}],notes:'A'.repeat(9000)});
 assert.equal(state.unexpected.length,1);assert.equal(state.unexpected[0].severity,'medium');
 assert.equal(state.notes.length,3000);
});
