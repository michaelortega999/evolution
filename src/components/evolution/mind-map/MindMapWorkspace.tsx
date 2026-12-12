import { EvoNodeActions } from "./EvoNodeActions";
import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useEvolutionData, useCloudStatus, uid, type EvolutionData } from "@/lib/evolution-data";
import { canConnect, canParent, mindNodeColor, type MindNode, type MindReference } from "@/lib/mind-map";
import { effectiveCardStyle } from "@/lib/utils";
import "./mind-map.css";

type Undo = { kind: "mindMaps" | "mindNodes" | "mindEdges"; id: string; deleted: boolean };
type CanvasGesture =
  | { kind: "node"; id: string; startX: number; startY: number; x: number; y: number }
  | { kind: "pan"; startX: number; startY: number; x: number; y: number }
  | { kind: "create"; startX: number; startY: number; point: { x: number; y: number } };
export function MindMapWorkspace() {
  const { data, mutate } = useEvolutionData();
  const cloud = useCloudStatus();
  const [active, setActive] = useState("");
  const [selected, setSelected] = useState("");
  const [trash, setTrash] = useState(false);
  const [undo, setUndo] = useState<Undo[]>([]);
  const [view, setView] = useState({ x: 30, y: 30, zoom: 1 });
  const [move, setMove] = useState<{id:string; x:number; y:number} | null>(null);
  const [creating, setCreating] = useState<{x:number;y:number} | null>(null);
  const [editorOpen, setEditorOpen] = useState(true);
  const canvasRef = useRef<HTMLDivElement>(null);
  const nodeElements = useRef(new Map<string, HTMLButtonElement>());
  const [nodeSizes, setNodeSizes] = useState<Record<string, { width: number; height: number }>>({});
  const panMode = useRef(false);
  const drag = useRef<CanvasGesture | null>(null);
  const map = data.mindMaps.find(m => m.id === active && !!m.deleted === trash) ?? data.mindMaps.find(m => !!m.deleted === trash);
  const nodes = data.mindNodes.filter(n => n.mapId === map?.id && !n.deleted);
  useLayoutEffect(() => {
    const next: Record<string, { width: number; height: number }> = {};
    for (const n of nodes) {
      const element = nodeElements.current.get(n.id);
      if (element) next[n.id] = { width: element.offsetWidth, height: element.offsetHeight };
    }
    setNodeSizes(current => {
      const keys = Object.keys(next);
      if (keys.length === Object.keys(current).length && keys.every(id => current[id]?.width === next[id].width && current[id]?.height === next[id].height)) return current;
      return next;
    });
  }, [nodes]);
  const node = nodes.find(n => n.id === selected);
  const edges = data.mindEdges.filter(e => e.mapId === map?.id && !e.deleted && nodes.some(n => n.id === e.from) && nodes.some(n => n.id === e.to));
  const readonly = cloud === "loading" || trash;
  const patchNode = (id:string, patch:Partial<MindNode>) => mutate(p => ({mindNodes:p.mindNodes.map(n => n.id === id ? {...n,...patch} : n)}));
  const setDeleted = (kind:Undo["kind"], id:string, deleted:boolean) => {
    const record = data[kind].find(r => r.id === id);
    if (!record) return;
    setUndo(s => [...s.slice(-19), {kind,id,deleted:!!record.deleted}]);
    mutate(p => ({[kind]:p[kind].map(r => r.id === id ? {...r,deleted} : r)}));
  };
  const restore = () => {
    const u = undo.at(-1); if (!u) return;
    // Only patch a record still held by this account. Never reinsert an old account's snapshot.
    mutate(p => ({[u.kind]:p[u.kind].map(r => r.id === u.id ? {...r,deleted:u.deleted} : r)}));
    setUndo(s => s.slice(0,-1));
  };
  const newMap = () => { const id = uid(); mutate(p => ({mindMaps:[...p.mindMaps,{id,title:"Untitled mind map"}]})); setActive(id); setSelected(""); setTrash(false); setView({x:30,y:30,zoom:1}); };
  const addNode = (parent?:MindNode, point?:{x:number;y:number}) => {
    if (!map || readonly) return;
    const id = uid();
    mutate(p => ({mindNodes:[...p.mindNodes,{id,mapId:map.id,title:"New idea",body:"",x:parent ? parent.x+260 : point ? point.x : (60-view.x)/view.zoom,y:parent ? parent.y+140 : point ? point.y : (60-view.y)/view.zoom,parentId:parent?.id,color:"primary"}]}));setSelected(id);
  };
  const canvasPoint = (clientX:number,clientY:number) => {
    const rect=canvasRef.current?.getBoundingClientRect();
    if(!rect)return {x:0,y:0};
    return {x:Math.round((clientX-rect.left-view.x)/view.zoom),y:Math.round((clientY-rect.top-view.y)/view.zoom)};
  };
  const begin = (e:PointerEvent, n?:MindNode) => {
    if (readonly || (e.button !== 0 && e.button !== 1)) return;
    e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);
    if(!n)canvasRef.current?.focus({preventScroll:true});
    if(n){
      drag.current={kind:"node",id:n.id,startX:e.clientX,startY:e.clientY,x:n.x,y:n.y};
      setSelected(n.id);
      return;
    }
    if(e.button===1 || e.shiftKey || panMode.current){
      drag.current={kind:"pan",startX:e.clientX,startY:e.clientY,x:view.x,y:view.y};
      return;
    }
    const point=canvasPoint(e.clientX,e.clientY);
    drag.current={kind:"create",startX:e.clientX,startY:e.clientY,point};
    setCreating(point);
  };
  const moving = (e:PointerEvent) => {
    const d=drag.current;if(!d)return;
    const dx=e.clientX-d.startX,dy=e.clientY-d.startY;
    if(d.kind==="node")setMove({id:d.id,x:d.x+dx/view.zoom,y:d.y+dy/view.zoom});
    else if(d.kind==="pan")setView(v=>({...v,x:d.x+dx,y:d.y+dy}));
    else {d.point=canvasPoint(e.clientX,e.clientY);setCreating(d.point);}
  };
  const end = (cancel=false) => {
    const d=drag.current;
    if(!d)return;
    if(!cancel&&d.kind==="node"&&move)patchNode(move.id,{x:Math.round(move.x),y:Math.round(move.y)});
    if(!cancel&&d.kind==="create")addNode(undefined,d.point);
    setMove(null);setCreating(null);drag.current=null;
  };
  const position = (n:MindNode) => move?.id === n.id ? move : n;
  const center = (n:MindNode) => {
    const p = position(n), size = nodeSizes[n.id] ?? { width: 200, height: 110 };
    return { x: p.x + size.width / 2, y: p.y + size.height / 2 };
  };
  const references = ([['goals','Goal','/goals'],['evoTasks','Task','/notes'],['notes','To-do','/notes'],['projects','Project','/business'],['visionOutcomes','Vision','/vision']] as const).flatMap(([kind,label,url]) => data[kind].map(r => ({kind,id:r.id,label:`${label}: ${'title' in r ? r.title : 'text' in r ? r.text : 'name' in r ? r.name : r.id}`,url})));
  const linked = node?.reference && references.find(r => r.kind === node.reference?.kind && r.id === node.reference.id);
  return <section className="mind-workspace" aria-label="Mind Map workspace">
    <div className="mind-toolbar">
      <label>Mind map<select aria-label="Saved mind maps" value={map?.id ?? ""} onChange={e=>{setActive(e.target.value);setSelected("");setView({x:30,y:30,zoom:1});}}><option value="" disabled>Choose a map</option>{data.mindMaps.filter(m=>!!m.deleted===trash).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
      <button disabled={cloud==="loading"} onClick={newMap}>New map</button>
      <button disabled={!map || readonly} onClick={()=>addNode()}>Add node</button>
      <button disabled={!map || trash} aria-expanded={editorOpen} onClick={()=>setEditorOpen(open=>!open)}>{editorOpen ? "Hide node details" : "Show node details"}</button>
      <button disabled={!undo.length || cloud==="loading"} onClick={restore}>Undo delete</button>
      <button aria-pressed={trash} onClick={()=>{setTrash(!trash);setSelected("");}}>{trash ? "Active maps" : "Trash"}</button>
      <span role="status">{cloud === "synced" ? "Saved to your account" : cloud === "signed-out" ? "Saved on this device · sign in to sync" : cloud === "error" ? "Sync unavailable · kept on this device" : "Saving / syncing…"}</span>
    </div>
    {map ? <>
      <div className="mind-toolbar"><label>Map name<input aria-label="Map name" disabled={readonly} maxLength={100} value={map.title} onChange={e=>mutate(p=>({mindMaps:p.mindMaps.map(m=>m.id===map.id?{...m,title:e.target.value}:m)}))}/></label><button disabled={cloud==="loading"} onClick={()=>{if(trash || window.confirm('Move this map to Trash? You can restore it at any time.'))setDeleted("mindMaps",map.id,!trash);}}>{trash?"Restore map":"Move map to trash"}</button></div>
      {trash ? <p>This map and its nodes are kept safely in Trash. Restore it to continue.</p> : <div className={`mind-layout${editorOpen ? "" : " mind-layout-editor-hidden"}`}>
        <div className="mind-board-wrap">
          <div className="mind-toolbar mind-canvas-controls"><button onClick={()=>setView(v=>({...v,zoom:Math.max(.25,v.zoom-.1)}))} aria-label="Zoom out">−</button><output>{Math.round(view.zoom*100)}%</output><button onClick={()=>setView(v=>({...v,zoom:Math.min(2,v.zoom+.1)}))} aria-label="Zoom in">+</button><button onClick={()=>setView({x:30,y:30,zoom:1})}>Reset view</button><span>Click or drag the grid to add an idea. Hold Space and drag to pan.</span></div>
          <div ref={canvasRef} className="mind-canvas" aria-label="Planning canvas. Click or drag to add an idea. Hold Space and drag to pan." tabIndex={0} onKeyDown={e=>{if(e.target===e.currentTarget&&e.code==="Space"){e.preventDefault();panMode.current=true;}}} onKeyUp={e=>{if(e.target===e.currentTarget&&e.code==="Space"){e.preventDefault();panMode.current=false;}}} onBlur={()=>{panMode.current=false;}} onPointerDown={e=>begin(e)} onPointerMove={moving} onPointerUp={()=>end()} onPointerCancel={()=>end(true)}>
            <div className="mind-plane" style={{transform:`translate(${view.x}px,${view.y}px) scale(${view.zoom})`}}>
              <svg className="mind-lines" aria-hidden="true">{[...edges.map(e=>({id:e.id,from:e.from,to:e.to})),...nodes.filter(n=>n.parentId).map(n=>({id:`parent-${n.id}`,from:n.parentId!,to:n.id}))].map(e=>{const a=nodes.find(n=>n.id===e.from),b=nodes.find(n=>n.id===e.to);if(!a||!b)return null;const p=center(a),q=center(b);return <line key={e.id} x1={p.x} y1={p.y} x2={q.x} y2={q.y}/>;})}</svg>
              {creating&&<div className={`mind-node mind-node-preview card-surface card-style-${effectiveCardStyle(data.settings)}`} style={{left:creating.x,top:creating.y,"--card-line":"var(--evo-primary)","--card-accent":"var(--evo-primary)"} as CSSProperties} aria-hidden="true"><strong>New idea</strong></div>}
              {nodes.map(n=><button key={n.id} ref={element=>{if(element)nodeElements.current.set(n.id,element);else nodeElements.current.delete(n.id);}} className={`mind-node card-surface card-style-${effectiveCardStyle(data.settings)}`} aria-pressed={node?.id===n.id} style={{left:position(n).x,top:position(n).y,"--card-line":mindNodeColor(n.color),"--card-accent":mindNodeColor(n.color),color:mindNodeColor(n.color)} as CSSProperties} onPointerDown={e=>begin(e,n)} onClick={()=>setSelected(n.id)} onKeyDown={e=>{const delta:Record<string,[number,number]>={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]};if(delta[e.key]){e.preventDefault();patchNode(n.id,{x:n.x+delta[e.key][0],y:n.y+delta[e.key][1]});}}}><strong>{n.title || "Untitled idea"}</strong>{n.body && <small>{n.body}</small>}{(n.reference || n.eventId || n.goalId) && <small>Linked record</small>}</button>)}
            </div>
            {!nodes.length && <p className="mind-empty">Add your first idea, then connect what belongs together.</p>}
          </div>
          <div className="mind-mobile-list"><p>Tap a node to edit. Parent and connection controls keep the mobile view simple.</p>{nodes.map(n=><button key={n.id} aria-pressed={n.id===selected} onClick={()=>setSelected(n.id)}>{n.parentId?"Child · ":""}{n.title || "Untitled idea"}</button>)}</div>
        </div>
        {editorOpen&&<aside className="mind-editor card-surface">
          {node ? <>
            <label>Node title<input maxLength={120} value={node.title} onChange={e=>patchNode(node.id,{title:e.target.value})}/></label>
            <label>Details<textarea maxLength={2000} rows={4} value={node.body} onChange={e=>patchNode(node.id,{body:e.target.value})}/></label>
            {!readonly && <EvoNodeActions key={node.id} node={node} />}
            <label>Color<select value={node.color} onChange={e=>patchNode(node.id,{color:e.target.value as MindNode["color"]})}><option value="primary">Theme primary</option><option value="secondary">Theme secondary</option><option value="muted">Theme muted</option></select></label>
            <label>Parent<select value={nodes.some(n=>n.id===node.parentId)?node.parentId:""} onChange={e=>{if(!e.target.value||canParent(nodes,node.id,e.target.value))patchNode(node.id,{parentId:e.target.value||undefined});}}><option value="">No parent</option>{nodes.filter(n=>canParent(nodes,node.id,n.id)).map(n=><option key={n.id} value={n.id}>{n.title}</option>)}</select></label>
            <button onClick={()=>addNode(node)}>Add child</button>
            <label>Connect to<select value="" onChange={e=>{const to=e.target.value;if(canConnect(data.mindNodes,data.mindEdges,map.id,node.id,to))mutate(p=>({mindEdges:[...p.mindEdges,{id:uid(),mapId:map.id,from:node.id,to}]}));}}><option value="">Choose a related node</option>{nodes.filter(n=>canConnect(nodes,edges,map.id,node.id,n.id)).map(n=><option key={n.id} value={n.id}>{n.title}</option>)}</select></label>
            {edges.filter(e=>e.from===node.id||e.to===node.id).map(e=><button key={e.id} onClick={()=>setDeleted("mindEdges",e.id,true)}>Disconnect {nodes.find(n=>n.id===(e.from===node.id?e.to:e.from))?.title}</button>)}
            <label>Reference existing record<select value={node.reference?`${node.reference.kind}:${node.reference.id}`:""} onChange={e=>{const r=references.find(r=>`${r.kind}:${r.id}`===e.target.value);patchNode(node.id,{reference:r?{kind:r.kind,id:r.id}:undefined});}}><option value="">No reference</option>{node.reference&&!linked&&<option value={`${node.reference.kind}:${node.reference.id}`}>Record no longer available</option>}{references.map(r=><option key={`${r.kind}:${r.id}`} value={`${r.kind}:${r.id}`}>{r.label}</option>)}</select></label>
            {linked&&<a href={linked.url}>Open {linked.label}</a>}
            <button onClick={()=>{setDeleted("mindNodes",node.id,true);setSelected("");}}>Delete node (recoverable)</button>
          </> : <p>Select a node to edit, connect or link it to an existing record.</p>}
          <details><summary>Deleted nodes</summary>{data.mindNodes.filter(n=>n.mapId===map.id&&n.deleted).map(n=><button key={n.id} onClick={()=>setDeleted("mindNodes",n.id,false)}>Restore {n.title}</button>)}</details>
        </aside>}
      </div>}
    </> : <p>Create a mind map to start planning. Deleted maps stay in Trash until restored.</p>}
  </section>;
}
