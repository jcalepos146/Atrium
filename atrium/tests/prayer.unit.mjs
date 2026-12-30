import {test} from 'node:test';
import assert from 'node:assert/strict';
import {office,missal} from '../dist/app/hours.js';
import {devotions} from '../dist/app/devotions.js';
import {texts} from '../dist/app/liturgical-texts.js';
import {mountPrayer} from '../dist/app/prayer.js';

function inspect(steps){
  assert(steps.length);
  for(const {title,text} of steps){
    assert(title&&text.trim());
    assert.doesNotMatch(text,/undefined|wait\d+|^[@$&]|<script/im);
  }
}
test('seven days of eight hours, with complete canticles',()=>{
  for(let i=0;i<7;i++){
    const hours=office(i);
    assert.equal(Object.keys(hours).length,8);
    Object.values(hours).forEach(inspect);
    for(const name of ['Lauds','Vespers','Compline'])assert(hours[name].some(s=>s.title.match(/Benedictus|Magnificat|Nunc dimittis/)));
  }
});
test('parallel missal has corresponding Latin and English readings and canon',()=>{
  const forms=Object.values(missal());
  assert.equal(forms.length,7);
  for(const steps of forms){
    inspect(steps);
    inspect(steps.map(s=>({title:s.title,text:s.latin})));
    assert(steps.find(s=>s.title==='Gospel').latin.length>200);
    assert.match(steps.find(s=>s.title==='Consecration').latin,/HOC EST ENIM CORPUS MEUM/);
  }
  assert.match(texts.license,/Copyright .* Divinum Officium/);
});
test('devotional sequences work entirely in memory',()=>{
  for(const d of devotions)Object.values(d.options).forEach(inspect);
  for(const sequence of Object.values(devotions[0].options)){
    assert.equal(sequence.length,68);
    assert.equal(sequence.filter(s=>s.text.startsWith('Hail Mary')).length,53);
  }
  assert.equal(Object.values(devotions[2].options)[0].length,16);
  assert.doesNotMatch(mountPrayer.toString(),/localStorage|sessionStorage|fetch\(|XMLHttpRequest/);
});
