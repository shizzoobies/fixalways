import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cityKey} from "../scripts/import-dbpr.mjs";
import {resolvePhones} from "../scripts/regions.mjs";
import {cities} from "../src/data/market.js";
import {area} from "../lib/claims.js";

const read=file=>JSON.parse(readFileSync("src/data/"+file+".json","utf8"));
test("municipal names and local communities are unique and claimable",()=>{
  const slugs=new Set(cities.map(c=>c.slug));
  assert.equal(slugs.size,cities.length);
  assert.ok(cities.length>=600);
  for(const place of ["Starke","Hawthorne","Melrose","Waldo","Keystone Heights","Interlachen","Lake Butler","Brooker","Lawtey","Citra","High Springs","Earleton"]){
    assert.ok(slugs.has(cityKey(place)));
    assert.equal(area(cityKey(place),"hvac").city,cityKey(place));
  }
  for(const [name,expected] of [["Stark","starke"],["SAINT AUGUSTINE","st-augustine"],["Ft. Myers","fort-myers"],["St. Johns","st-johns"],["Port Saint Lucie","port-st-lucie"]]){
    assert.equal(cityKey(name),expected);
  }
  const centers=read("centers");
  for(const [slug,[a,b]] of Object.entries(centers)){
    assert.ok(slugs.has(slug)&&a>24&&a<32&&b>-88&&b<-79);
  }
});
test("regional contacts require unique license, name and valid source details",()=>{
  const row={id:"example",name:"Acme Electrical LLC",licenses:["EC0001234"]};
  const state={areas:{"starke/electrical":[row]}};
  const record={key:"leeElec",name:"Acme Electrical",city:"STARKE",license:"EC01234",phone:"904-345-6789"};
  const match=(entries,skip={})=>resolvePhones(state,skip,entries,"2026-12-30");
  assert.equal(match([record]).example.license,row.licenses[0]);
  for(const diff of [{city:"Miami"},{license:"EC44444"},{name:"ACME ROOFING"},{key:"unknown"},{phone:"5555555"},
    {key:"pcb",page:39},{key:"brevard",status:"A",expires:"2026-08-31"}]){
    assert.deepEqual(match([{...record,...diff}]),{});
  }
  assert.deepEqual(match([record],{example:{phone:"9044445555"}}),{});
  assert.deepEqual(match([record,{...record,phone:"9044445555"}]),{});
  assert.deepEqual(match([record,{...record,name:"Other company"}]),{});
  assert.equal(match([{...record,key:"brevard",status:"A",expires:"2028-08-31"}]).example.phone,"9043456789");
});
test("municipal snapshots omit private information and reference a current state record",()=>{
  const published=read("regional-phones").matches,previous=read("registration-phones").matches;
  const records=new Map(Object.values(read("state-records").areas).flat().map(x=>[x.id,x]));
  for(const [id,r] of Object.entries(published)){
    assert.ok(!previous[id]&&records.get(id)?.licenses.includes(r.license));
    assert.ok(["leeRoof","leePlumb","leeElec","brevard","pcb"].includes(r.key));
    assert.ok(Object.keys(r).every(k=>["key","license","phone","page","expiry"].includes(k)));
    assert.match(r.phone,/^[2-9]\d{2}[2-9]\d{6}$/);
  }
});
