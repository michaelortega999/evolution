import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SequenceFrame} from '../../src/components/evolution/sequence/SequenceFrame';
const counts=[0,0,0];
const names=['Evo Chat','Vision Board','Goals & Tasks'];
function Sample({index}:{index:number}) {
 const [draft,setDraft]=useState('');
 useEffect(()=>{counts[index]++},[]);
 return <><h1>{names[index]}</h1><p>Navigation test fixture · illustrative content · no account or AI connection</p><textarea aria-label={'Draft '+index} placeholder="Draft kept when changing workspaces" value={draft} onChange={e=>setDraft(e.target.value)}/><div className="test-surface" data-test-surface={index}><h2>{['Think.','Envision.','Execute.'][index]}</h2><p>Swipe on empty workspace space.</p></div><div draggable className="drag-item">Draggable image placeholder</div><div className="horizontal"><div>Horizontally scrollable content retains its own gestures.</div></div><p className="select-text">Text selection must not navigate.</p><div style={{height:900,flexShrink:0}}>Scroll position test area</div></>;
}
const pause=()=>new Promise(r=>setTimeout(r,35));
function App(){
const [active,setActive]=useState(0),[result,setResult]=useState('Ready');
async function run(){
 const out:string[]=[];
 const assert=(condition:boolean,name:string)=>{if(!condition)throw Error(name);out.push('PASS '+name)};
 const node=(i:number)=>document.querySelectorAll<HTMLButtonElement>('.sequence-nodes button')[i];
 const panel=(i:number)=>document.querySelector<HTMLElement>('#sequence-panel-'+i)!;
 const surface=(i:number)=>document.querySelector<HTMLElement>('[data-test-surface="'+i+'"]')!;
 const wheel=(el:Element,x:number,y=0)=>{const e=new WheelEvent('wheel',{deltaX:x,deltaY:y,bubbles:true,cancelable:true});el.dispatchEvent(e);return e.defaultPrevented};
 const key=(el:Element)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',altKey:true,shiftKey:true,bubbles:true,cancelable:true}));
 const current=()=>Number(document.querySelector('[aria-current="step"]')!.id.slice(-1));
 try{
 node(0).click();await pause();(document.activeElement as HTMLElement)?.blur();
 const input=document.querySelector<HTMLTextAreaElement>('[aria-label="Draft 0"]')!;input.focus();
 key(input);wheel(surface(0),150);await pause();assert(current()===0,'typing blocks keyboard and wheel');input.blur();
 assert(!wheel(surface(0),12,150),'vertical scrolling remains native');await pause();assert(current()===0,'vertical movement stays in workspace');
 assert(!wheel(surface(0),-150),'first boundary remains native');
 wheel(document.querySelector('.drag-item')!,150);await pause();assert(current()===0,'draggable items protected');
 wheel(document.querySelector('.horizontal div')!,150);await pause();assert(current()===0,'horizontal scrollers protected');
 const range=document.createRange();range.selectNodeContents(document.querySelector('.select-text')!);window.getSelection()!.removeAllRanges();window.getSelection()!.addRange(range);wheel(surface(0),150);await pause();assert(current()===0,'selected text protected');window.getSelection()!.removeAllRanges();
 panel(0).scrollTop=160;
 wheel(surface(0),110);await pause();assert(current()===1,'trackpad horizontal intent advances');
 wheel(surface(1),180);await pause();assert(current()===1,'wheel momentum cannot skip workspace');
 node(0).click();await pause();assert(panel(0).scrollTop===160,'scroll position retained');
 node(2).click();await pause();assert(current()===2,'direct node navigation');
 node(0).click();await pause();node(0).focus();key(node(0));await pause();assert(current()===1,'keyboard shortcut from navigator');
 const s=surface(1);s.dispatchEvent(new PointerEvent('pointerdown',{pointerId:2,pointerType:'touch',isPrimary:true,clientX:400,clientY:300,bubbles:true}));s.dispatchEvent(new PointerEvent('pointerup',{pointerId:2,pointerType:'touch',isPrimary:true,clientX:250,clientY:310,bubbles:true}));await pause();assert(current()===2,'synthetic touchscreen swipe');
 assert(panel(0).inert && panel(0).hidden,'inactive workspace inert and hidden');
 assert(counts.every(n=>n===1),'visited workspaces mount only once');
 node(0).click();await pause();setResult(out.join('\n'));
 }catch(e){setResult(out.join('\n')+'\nFAIL '+e)}
}
return <><header className="fixture-label">SEQUENCE 001 · ISOLATED NAVIGATION TEST <button onClick={run}>Run interaction checks</button></header><pre role="status">{result}</pre><SequenceFrame active={active} onNavigate={setActive}>{[0,1,2].map(i=><Sample key={i} index={i}/>)}</SequenceFrame></>}
createRoot(document.getElementById('root')!).render(<App/>);
