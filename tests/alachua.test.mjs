import assert from "node:assert/strict";
import test from "node:test";
import {candidates} from "../scripts/alachua.mjs";

const row={id:"a",licenses:["EC0000001"],name:"Example Electric LLC"};
const state={areas:{"starke/electrical":[row],"starke/plumbing":[{...row,id:"b"}]}};
const group=(ApplicantCompanyName,total)=>({attributes:{ApplicantCompanyName,total}});
const data={features:[group("Example Electric",3),group("EXAMPLE ELECTRIC, LLC",2),group("",10),group("Other",1)]};

test("Alachua totals generate review leads only within the correct trade",()=>{
  assert.deepEqual(candidates(state,"electrical",data),{
    permits:16,leads:[{...row,city:"starke",trade:"electrical",count:5}]
  });
  const duplicate={areas:{...state.areas,"hawthorne/electrical":[{...row,id:"c"}]}};
  assert.deepEqual(candidates(duplicate,"electrical",data).leads,[]);
});
test("permit reports reject missing, truncated and invalid totals",()=>{
  for(const bad of [{},{...data,exceededTransferLimit:true},{...data,error:{}},{features:[group("Example Electric",-1)]}]){
    assert.throws(()=>candidates(state,"electrical",bad));
  }
});
