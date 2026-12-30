import centers from "./centers.json";
import state from "./state-records.json";
import {enrich} from "./contacts.js";
import {direct} from "./direct.js";
import {cities} from "./market.js";
import {services} from "./services.js";

export const dated = state.retrieved;
export const areas = cities.flatMap(({slug,name})=>services.map(({key})=>({
  city:slug, name, trade:key
})));
const snapshots=new Map();
export function directory(city,trade) {
  const key=city+"/"+trade;
  if(snapshots.has(key))return snapshots.get(key);
  const business=direct.filter(d=>d.cities.includes(city)&&d.trade===trade)
    .map(({cities,trade,...fields})=>({...fields,id:fields.id+"-"+city}));
  const listings=(state.areas[city+"/"+trade]||[]).map(enrich);
  const rows=[...business,...listings.sort((a,b)=>Number(!!(b.phone||b.website))-Number(!!(a.phone||a.website)))];
  snapshots.set(key,rows);
  return rows;
}

// Postal communities without a Census center use a short list of adjacent towns.
const neighbors={
  melrose:["keystone-heights","hawthorne","waldo","starke","gainesville"],
  florahome:["interlachen","keystone-heights","palatka"],
  "putnam-hall":["keystone-heights","interlachen","hawthorne"],
  grandin:["interlachen","keystone-heights","palatka"],
  "orange-heights":["hawthorne","waldo","gainesville"],
  earleton:["waldo","hawthorne","gainesville"],
  graham:["starke","waldo","gainesville"],
  "lake-geneva":["keystone-heights","starke","middleburg"],
  hollister:["interlachen","palatka","hawthorne"],
  citra:["mcintosh","ocala","gainesville"],
  sanderson:["macclenny","lake-city","baldwin"]
};
const reachable=new Map();
export function nearby(city,trade){
  if(!reachable.has(trade))reachable.set(trade,cities.filter(c=>directory(c.slug,trade).some(r=>r.phone||r.website)));
  const candidates=reachable.get(trade);
  if(!centers[city])return (neighbors[city]||[]).map(slug=>candidates.find(c=>c.slug===slug)).filter(Boolean).slice(0,3);
  const [lat,lng]=centers[city];
  const scale=Math.cos(lat*Math.PI/180);
  return candidates.filter(c=>c.slug!==city&&centers[c.slug]).map(c=>{
    const [x,y]=centers[c.slug];
    return {...c,miles:69*Math.hypot(lat-x,(lng-y)*scale)};
  }).filter(c=>c.miles<=35).sort((a,b)=>a.miles-b.miles).slice(0,3);
}
