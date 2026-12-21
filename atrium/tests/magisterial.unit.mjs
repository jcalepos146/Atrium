import { test } from 'node:test';
import assert from 'node:assert/strict';
import { magisterialSources } from '../dist/app/magisterial.js';

const w = {id:'denz:doc/example', title:'Example <source>', sourceDate:{year:649,exact:true},
  sourceLibrary:[{file:'example.la',language:'la',edition:'Dated edition',sha256:'a'.repeat(64),rights:'PD',coverage:'Canons only',transcription:'Existing transcription',source:'https://example.org'}],
  sourceCandidates:[{rights:'link-only',source:'https://example.org/candidate',edition:'Modern translation',coverage:'Candidate',hold:'Permission pending'}]};

test('source edition and acquisition hold remain distinct', () => {
  const html = magisterialSources([w]);
  assert.match(html,/denzinger\/sources\/#\/full\/example\/example.la/);
  assert.match(html,/Read source edition \(Latin\)/);
  assert.match(html,/External source \(link only\)/);
  assert.match(html,/Canons only/);
  assert.match(html,/Permission pending/);
  assert.match(html,/Example &lt;source&gt; \(649\)/);
  assert.doesNotMatch(html,/#\/read\/|Download text/);
});
test('reject wrong file, malformed hash, or unsafe candidate URL', () => {
  assert.equal(magisterialSources([{...w,sourceLibrary:[{...w.sourceLibrary[0],file:'../example.la'}],sourceCandidates:[{...w.sourceCandidates[0],source:'javascript:alert(1)'}]}]), '');
  assert.equal(magisterialSources([{...w,sourceLibrary:[{...w.sourceLibrary[0],sha256:'none'}],sourceCandidates:[]}]), '');
});
