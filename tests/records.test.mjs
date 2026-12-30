import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import {extract} from "../scripts/import-dbpr.mjs";
import {direct} from "../src/data/direct.js";
import {cities,labels} from "../src/data/market.js";
test("DBPR extraction drops personal, inactive, expired and out of scope records",()=>{
  const line=["06","CCC","A Person","Example Roofing LLC","","","Private St","","JACKSONVILLE","FL","","","12345","C","A","","","09/30/2027","","","",""];
  function parse(diff){
    return extract(Object.assign([...line],diff).map(v=>'"'+v+'"').join(","),"06","2026-12-30");
  }
  assert.deepEqual(parse({}),{name:line[3],city:"jacksonville",trade:"roofing",license:"CCC12345"});
  for(const diff of [{3:""},{3:line[2]},{14:"I"},{17:"09/30/2025"},{1:"CGC"},{9:"GA"}])assert.equal(parse(diff),undefined);
  assert.throws(()=>extract('"broken"',"06","2026-12-30"));
});
test("snapshot is limited to sourced listing data and stable record IDs",()=>{
  const state=JSON.parse(readFileSync("src/data/state-records.json","utf8"));
  for(const source of state.sources)assert.equal(new URL(source.url).hostname,"www2.myfloridalicense.com");
  const seen=new Set();
  for(const [area,rows] of Object.entries(state.areas)){
    const [city,trade]=area.split("/");
    assert.ok(cities.some(c=>c.slug===city)&&Object.hasOwn(labels,trade));
    for(const row of rows){
      assert.deepEqual(Object.keys(row).sort(),["id","licenses","name"]);
      assert.match(row.id,/^fl-[a-f0-9]{20}$/);
      assert.ok(!seen.has(row.id));
      seen.add(row.id);
      assert.ok(row.licenses.every(n=>/^(CAC|CCC|CFC|EC)\d+$/.test(n)));
    }
  }
  for(const row of direct){
    assert.equal(new URL(row.source).hostname,new URL(row.website).hostname);
    assert.ok(row.checked && row.phone);
  }
  assert.ok(seen.size>14000);
  assert.equal(existsSync("src/data/fl"),false);
});
