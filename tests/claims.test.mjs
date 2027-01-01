import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import {validate,Invalid} from "../lib/claims.js";
import {decision} from "../lib/review.js";
import {onRequestPost} from "../functions/api/claims.js";
import {onRequestGet} from "../functions/api/profiles.js";

const previewOrigin="https://feature-independent-directory.fixalways.pages.dev";
const records=[{id:"fl-test",name:"Test Roofing LLC",licenses:["CCC12345"]}];
const request={id:"fl-test",kind:"claim",city:"jacksonville",trade:"roofing",business:"Test Roofing LLC",accepted:true,
  contact:"Tester",email:"tester@example.test",role:"Owner",evidence:"Private verification information",phone:"(904) 555-0123",
  website:"https://example.test",premium:true,about:"We specialize in shingle roof repairs.",specialties:"Roofing",hours:"Weekdays",areas:"Riverside",
  booking:"https://example.test/booking",projects:"Test project"};
const review={operator:"QA",verification:"preview-test"};
function fixture(origin=previewOrigin,host=new URL(origin).hostname){
  const db=new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001_contractors.sql","utf8"));
  const env={
    REVIEW_HOST:host,
    ASSETS:{fetch:async url=>{
      assert.equal(url,origin+"/registry/jacksonville_roofing.json");
      return Response.json(records);
    }},
    CLAIMS:{
      prepare:sql=>({bind:(...params)=>{
        const statement=db.prepare(sql);
        return {run:()=>statement.run(...params),all:()=>({results:statement.all(...params)})};
      }}),
      batch:items=>items.map(i=>i.all())
    }
  };
  const send=(diff={},source=origin)=>onRequestPost({env,request:new Request(origin+"/api/claims",{
    method:"POST",headers:{origin:source,"content-type":"application/json"},body:JSON.stringify({...request,...diff})
  })});
  const profiles=async()=> (await onRequestGet({env,request:new Request(origin+"/api/profiles?city=jacksonville&trade=roofing")})).json();
  const rows=()=>db.prepare("SELECT * FROM claims ORDER BY rowid").all();
  const decide=(row,action,options=review)=>{
    const {sql,params}=decision(row,action,options);
    return db.prepare(sql).all(...params);
  };
  return {rows,send,decide,profiles};
}
test("validate directory membership, preview contacts and public links",()=>{
  for(const change of [{trade:"toString"},{city:"unknown"},{id:"fake"},{business:"Other"},{accepted:false},{fax:"spam"},
    {email:"real@example.com"},{booking:"javascript:alert(1)"},{website:"https://user:secret@example.test"},
    {phone:"bad"},{evidence:"<script>"},{kind:"add",id:""},{projects:"a".repeat(401)}])
    assert.throws(()=>validate({...request,...change},records,true),Invalid);
});
test("duplicate retries do not publish or overwrite, review keeps private fields out",async()=>{
  const {send,rows,profiles,decide}=fixture();
  assert.equal((await send()).status,202);
  assert.equal((await send({phone:"9045550111"})).status,202);
  assert.equal(rows().length,1);
  const [row]=rows();
  assert.equal(row.status,"pending");
  assert.deepEqual(await profiles(),[]);
  assert.throws(()=>decide(row,"approve",{operator:"QA"}));
  decide(row,"approve");
  assert.deepEqual(await profiles(),[{id:request.id,name:request.business,city:request.city,trade:request.trade,
    phone:"9045550123",website:"https://example.test/",premium:false}]);
  assert.equal(decide(row,"decline").length,0);
  await send({email:"second@example.test"});
  assert.throws(()=>decide(rows()[1],"approve"),/UNIQUE/);
  decide(rows()[0],"revoke");
  assert.deepEqual(await profiles(),[]);
  decide(rows()[1],"approve",{...review,premium:true});
  const [published]=await profiles();
  assert.equal(published.about,request.about);
  assert.equal(published.booking,request.booking);
  assert.deepEqual(Object.keys(published).sort(),"about areas booking city hours id name phone premium projects specialties trade website".split(" "));
});
test("new businesses can receive corrections without transferring ownership",async()=>{
  const {send,rows,profiles,decide}=fixture();
  const add={business:"Another Test LLC",id:"",kind:"add",premium:false};
  assert.equal((await send(add)).status,202);
  const [row]=rows();
  assert.throws(()=>decide(row,"approve",{...review,premium:true}));
  decide(row,"approve");
  assert.equal((await send(add)).status,400);
  assert.equal((await send({...add,id:row.listing_id,kind:"correction"})).status,202);
  const correction=rows()[1];
  assert.throws(()=>decide(correction,"approve"));
  decide(correction,"resolve");
  assert.equal((await profiles()).length,1);
});
test("production claims stay separate from preview and require a real email",async()=>{
  const live=fixture("https://fixalways.com");
  assert.equal((await live.send()).status,400);
  assert.equal((await live.send({email:"owner@example.com"})).status,202);
  assert.equal(live.rows().length,1);
  assert.equal(live.rows()[0].status,"pending");
  assert.deepEqual(await live.profiles(),[]);
  const alias=fixture("https://fixalways.pages.dev","fixalways.com");
  assert.equal((await alias.send()).status,403);
  assert.equal(alias.rows().length,0);
  const wrong=fixture("https://fixalways.com","preview.fixalways.pages.dev");
  assert.equal((await wrong.send({email:"owner@example.com"})).status,403);
  assert.equal(wrong.rows().length,0);
});
test("reject oversized, cross-origin and excessive requests",async()=>{
  const {send,rows}=fixture();
  assert.equal((await send({},"https://other.test")).status,403);
  assert.equal((await send({about:"x".repeat(14000)})).status,400);
  for(let i=0;i<15;i++)assert.equal((await send({accepted:false})).status,400);
  assert.equal((await send()).status,429);
  assert.equal(rows().length,0);
});
