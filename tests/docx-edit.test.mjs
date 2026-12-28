import {test} from 'node:test';import assert from 'node:assert/strict';import {styledReplacement,alignTokens,validateFormat} from '../src/docx-edit.mjs';
test('mixed skill-label formatting remains bold only for the original label',()=>{
 const pieces=[{text:'Languages:',style:'bold'},{text:' Python, Java, SQL',style:'regular'}];const out=styledReplacement(pieces,'Languages: SQL, Python, Java');assert.equal(out.map(p=>p.text).join(''),'Languages: SQL, Python, Java');assert.equal(out[0].style,'bold');assert.ok(out.slice(1).filter(p=>p.text.trim()).every(p=>p.style==='regular'));
});
test('inserted body words inherit body formatting without rewriting unchanged tokens',()=>{
 const out=styledReplacement([{text:'Built ',style:'normal'},{text:'Python',style:'bold'},{text:' tools.',style:'normal'}],'Built reliable Python tools.');assert.equal(out.map(x=>x.text).join(''),'Built reliable Python tools.');assert.equal(out.find(x=>x.text==='Python').style,'bold');
});
test('paragraph alignment is bounded to prevent quadratic long-input work',()=>{assert.throws(()=>alignTokens('x '.repeat(1001),'x'));});
test('formatting changes require bounded explicit supported options',()=>{
 assert.doesNotThrow(()=>validateFormat({}));assert.doesNotThrow(()=>validateFormat({font:'Arial',scale:1.1,margin:.5}));for(const value of [{font:'unknown'},{scale:.4},{margin:0},{margin:3}])assert.throws(()=>validateFormat(value));
});
