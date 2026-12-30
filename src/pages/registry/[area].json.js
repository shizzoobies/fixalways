import {areas,directory} from "../../data/directory.js";
export function getStaticPaths(){
  return areas.map(({city,trade})=>({params:{area:city+"_"+trade},props:{city,trade}}));
}
export function GET({props:{city,trade}}){
  return Response.json(directory(city,trade));
}
