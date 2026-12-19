/* SPDX-License-Identifier: AGPL-3.0-or-later
 * Copyright (c) 2026 Bibliotheca Catholica contributors.
 * Verbatim search implementation from upstream commit 3f653836c45c9f40b4fe837b81e5d805a79f3048, scripts/search.js.
 */
/* Shared, dependency-free search rules. Imported records never enter selected search. */
(function(root){
  'use strict';
  var FOLD={'ł':'l','Ł':'L','ø':'o','Ø':'O','đ':'d','Đ':'D','ð':'d','Ð':'D','þ':'th','Þ':'Th','æ':'ae','Æ':'Ae','œ':'oe','Œ':'Oe','ß':'ss','ı':'i','ħ':'h','Ħ':'H'};
  function norm(s){return String(s||'').replace(/[łŁøØđĐðÐþÞæÆœŒßıħĦ]/g,function(c){return FOLD[c]}).replace(/\b([a-z])\.\s*([a-z])\./gi,'$1$2').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
  function imported(e){return e.type==='Book'||e.type==='Isidore Index author'}
  function search(entries,q,scope,limit){
    var query=norm(q),tokens=query.split(/\s+/).filter(Boolean);
    if(!tokens.length)return [];
    return entries.filter(function(e){return scope==='all'||(scope==='isidore'?imported(e):!imported(e))})
      .map(function(e){var title=norm(e.t),haystack=norm(e.x||e.t+' '+e.s),score=e.w||1,words=title.split(/[^a-z0-9]+/).filter(Boolean);
        if(!tokens.every(function(t){return haystack.indexOf(t)>=0}))return null;
        tokens.forEach(function(t){
          if(title.indexOf(t)===0)score+=4;else if(title.indexOf(t)>=0)score+=2.5;
          /* a whole word of the title beats a fragment inside another word ("art" in "Martin") */
          if(words.indexOf(t)>=0)score+=1.5;else if(words.some(function(w){return w.indexOf(t)===0}))score+=.75;
        });
        /* every query word in the title, and a title that is only the query plus a few words */
        if(tokens.length>1&&tokens.every(function(t){return title.indexOf(t)>=0}))score+=2;
        return {e:e,score:score+(title===query?10:0)};
      }).filter(Boolean).sort(function(a,b){return b.score-a.score||a.e.t.localeCompare(b.e.t)})
      .slice(0,limit||400).map(function(x){return x.e});
  }
  /* Closest curated title for a query with no matches (edit distance at most 2, first letter shared), or null. */
  function lev(a,b){var p=[],i,j,c;for(j=0;j<=b.length;j++)p[j]=j;for(i=1;i<=a.length;i++){var prev=p[0];p[0]=i;for(j=1;j<=b.length;j++){c=p[j];p[j]=Math.min(p[j]+1,p[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=c}}return p[b.length]}
  function suggest(entries,q){
    var query=norm(q).trim();if(query.length<4||/\s/.test(query)&&query.length>40)return null;
    var best=null,bd=3;
    entries.forEach(function(e){if(imported(e))return;norm(e.t).split(/[^a-z0-9]+/).forEach(function(w){
      if(w.length<4||w[0]!==query[0]||Math.abs(w.length-query.length)>2)return;
      var d=lev(query,w);if(d<bd||d===bd&&best&&(e.w||1)>best.w){bd=d;best={w:w,t:e.t,e:e}}})});
    return best&&bd<=2?best.e:null;
  }
  var api={search:search,imported:imported,suggest:suggest};
  if(typeof module!=='undefined')module.exports=api;else root.BCSearch=api;
})(typeof window!=='undefined'?window:globalThis);
