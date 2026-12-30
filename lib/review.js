// Called only by the operator CLI, never by the public Pages functions.
export function publication(row,premium=false){
  if(!["claim","add"].includes(row.kind))throw Error("Corrections cannot grant ownership.");
  const draft=JSON.parse(row.draft);
  const profile={id:row.listing_id,name:row.business,city:row.city,trade:row.trade,
    phone:draft.phone,website:draft.website,premium};
  if(premium){
    if(!draft.about)throw Error("No premium content submitted.");
    for(const key of ["about","hours","specialties","areas","projects","booking"])profile[key]=draft[key];
  }
  return profile;
}

export function decision(row,action,{operator,verification,premium=false}){
  if(!operator?.trim())throw Error("Reviewer name required.");
  if(!row || row.status!==(action==="revoke"?"approved":"pending"))throw Error("Check current request status.");
  let status,profile=null;
  if(action==="approve"){
    if(!["domain","callback","preview-test"].includes(verification))throw Error("Independent verification required.");
    if(verification==="preview-test" && !row.email.endsWith(".test"))throw Error("Test records only.");
    status="approved";
    profile=JSON.stringify(publication(row,premium));
  }else if(action==="decline")status="declined";
  else if(action==="revoke" || (action==="resolve" && row.kind==="correction"))status="superseded";
  else throw Error("Invalid decision.");
  const reviewer=operator.trim()+(action==="approve"?" ("+verification+")":"");
  return {
    sql:"UPDATE claims SET status=?,public_profile=?,reviewed_at=unixepoch(),reviewed_by=? WHERE id=? AND status=? AND draft=? RETURNING id,status",
    params:[status,profile,reviewer,row.id,row.status,row.draft]
  };
}
