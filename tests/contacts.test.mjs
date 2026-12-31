import {matchContacts} from "../scripts/contacts.mjs";
import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
const read=file=>JSON.parse(readFileSync("src/data/"+file+".json","utf8"));
test("only unambiguous, current license and business matches qualify",()=>{
  const state={areas:{"miami/roofing":[{name:"Atlantic Roofers LLC",licenses:["CCC12345"],id:"a"}]}};
  const date="2026-12-30";
  const c={license1:"CCC12345",license1Expiration:"2027-01-01",name:"ATLANTIC ROOFERS (CCC)",phone:"904-333-2222"};
  const run=contractors=>matchContacts(state,{updatedAt:date,contractors},date);
  assert.equal(run([c]).a.phone,"9043332222");
  for(const change of [{name:"Other Roofing"},{license1:"CCC1111"},{phone:"555"},{license1Expiration:"2025-12-30"}])
    assert.deepEqual(run([{...c,...change}]),{});
  assert.deepEqual(run([c,{...c,phone:"904-888-6666"}]),{});
  assert.deepEqual(run([c,{...c,name:"Other business"}]),{});
});
test("published contact files contain no emails or addresses and point to licensed businesses",()=>{
  const {matches}=read("registration-phones"),regional={...read("regional-phones").matches,...read("palm-coast").matches},sites=read("business-sites");
  const rows=Object.values(read("state-records").areas).flat();
  const byId=new Map(rows.map(x=>[x.id,x]));
  for(const [id,row] of Object.entries(matches)){
    assert.deepEqual(Object.keys(row).sort(),["expiry","license","phone"]);
    assert.ok(byId.get(id).licenses.includes(row.license));
    assert.match(row.phone,/^[2-9]\d{9}$/);
  }
  for(const [license,site] of Object.entries(sites)){
    const row=rows.find(r=>r.licenses.includes(license));
    assert.ok(row);
    assert.ok(["phone","license","business"].includes(site.evidence));
    if(site.evidence==="business")assert.equal(row.id,site.businessId);
    if(site.evidence==="phone")assert.equal(site.matchedPhone,(matches[row.id]||regional[row.id]).phone);
    assert.equal(new URL(site.website).protocol,"https:");
    assert.ok(!JSON.stringify(site).includes("@"));
  }
});
