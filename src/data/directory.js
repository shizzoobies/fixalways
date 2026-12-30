import state from "./state-records.json";
import {enrich} from "./contacts.js";
import {direct} from "./direct.js";
import {cities} from "./market.js";
import {services} from "./services.js";

export const dated = state.retrieved;
export const areas = cities.flatMap(({slug,name})=>services.map(({key})=>({
  city:slug, name, trade:key
})));
export function directory(city,trade) {
  const business=direct.filter(d=>d.cities.includes(city)&&d.trade===trade)
    .map(({cities,trade,...fields})=>({...fields,id:fields.id+"-"+city}));
  const listings=(state.areas[city+"/"+trade]||[]).map(enrich);
  return [...business,...listings.sort((a,b)=>Number(!!(b.phone||b.website))-Number(!!(a.phone||a.website)))];
}
