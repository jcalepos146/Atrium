import test from 'node:test';
import assert from 'node:assert/strict';
import {matchAtlas} from '../dist/atlas/match.mjs';

const atlas = {
  books: [{id:'scan', title:'Document'}, {id:'scan2', title:'Document'}],
  nodes: [{id:'entry:54', kind:'entry'}, {id:'entry:54a', kind:'entry'}]
};
const edition = {
  id:'denz:edition/test', source:'https://archive.org/details/scan/page/1',
  text:{local:'texts/test.txt', sha256:'a'.repeat(64)}, rights:{hosting:'hosted'}
};
const match = (changes, source='denz') => matchAtlas(atlas, {works:[{
  title:'Document', source, entryIds:['54'], editions:[{...edition,...changes}]
}]});

test('match exact item and explicit work entry without title or prefix guesses', () => {
  const {volumes,entries} = match({});
  for (const rows of [volumes, entries]) {
    assert.equal(rows[0].readings[0].href, '../#/read/denz%3Aedition%2Ftest');
    assert.equal(rows[1].readings.length, 0);
  }
  assert.equal(match({},'bc').entries[0].readings.length, 0);
});

test('a print comparison is distinguished from the edition source and duplicates collapse', () => {
  const withWitness = id => match({rights:{hosting:'hosted', statement:'Witness https://archive.org/details/'+id}});
  assert.equal(withWitness('scan').volumes[0].readings.length,1);
  assert.equal(withWitness('scan2').volumes[1].readings[0].basis,'Comparison witness');
  assert.equal(match({source:'https://other.test/details/scan'}).volumes[0].readings.length,0);
});

test('reject linked, incomplete, or unverifiable editions', () => {
  for (const change of [{rights:{hosting:'link'}},{text:null},{text:{path:'x',sha256:'bad'}},{text:{sha256:'0'.repeat(64)}}]) {
    const {volumes, entries} = match(change);
    assert.ok([...volumes,...entries].every(row=>!row.readings.length));
  }
});
