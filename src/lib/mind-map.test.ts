import { describe,it,expect } from "vitest";
import { canParent,canConnect,type MindNode } from "./mind-map";
import { mergeValue } from "./record-merge";
const a:MindNode={id:"a",mapId:"m",title:"A",body:"",x:0,y:0,color:"primary"};
const b:MindNode={...a,id:"b",parentId:"a"};
describe("mind maps",()=>{
 it("prevents cycles, self-parenting, missing and cross-map parents",()=>{
  expect(canParent([a,b],"a","b")).toBe(false);
  expect(canParent([a,b],"a","a")).toBe(false);
  expect(canParent([a,b],"b","a")).toBe(true);
  expect(canParent([a,{...b,mapId:"other"}],"a","b")).toBe(false);
  expect(canParent([a,{...b,deleted:true}],"a","b")).toBe(false);
 });
 it("rejects duplicate, self and deleted-node connections",()=>{
  expect(canConnect([a,b],[],"m","a","b")).toBe(true);
  expect(canConnect([a,b],[{id:"edge",mapId:"m",from:"b",to:"a"}],"m","a","b")).toBe(false);
  expect(canConnect([a,b],[],"m","a","a")).toBe(false);
  expect(canConnect([a,{...b,deleted:true}],[],"m","a","b")).toBe(false);
 });
 it("uses record merges to retain independent node edits and recoverable deletion",()=>{
  const result=mergeValue([a,b],[{...a,title:"Changed"},b],[a,{...b,deleted:true}],0) as MindNode[];
  expect(result.find(n=>n.id==="a")?.title).toBe("Changed");
  expect(result.find(n=>n.id==="b")).toMatchObject({deleted:true,parentId:"a",body:""});
 });
});
