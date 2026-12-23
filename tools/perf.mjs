// node tools/perf.mjs <dist> <port>: czasy otwarcia ekranów i praca w tle; 600 treningów, CPU x4
import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');const [,,dist,port]=process.argv;const U=`http://localhost:${port}/`;
serve(dist,+port);
const LOW=['leg-extension-machine','standing-leg-curls','back-extension-hyperextension','cable-crunch','hip-adduction-machine','squat-barbell'],UP=['chest-fly-machine','kelso-shrug-machine','pull-up','incline-bench-press-smith-machine','bench-press-barbell','triceps-pushdown','lateral-raise-machine'];
let n=0;const now=Date.now();const items=(ids,k)=>ids.map((exerciseId,j)=>({id:'i'+n++,exerciseId,notes:'',sets:[0,1,2,3].map(z=>({id:'s'+n++,type:z?'normal':'warmup',kg:40+j*5+k,reps:9-z%2,done:true}))}));
const ws=Array.from({length:600},(_,i)=>{const start=now-(i*2+1)*864e5;return{id:'w'+i,name:i%2?'Upper A':'Lower',start,end:start+36e5,notes:'',gymId:'g'+(i%3+1),planId:i%2?'pu':'pl',items:items(i%2?UP:LOW,Math.floor((600-i)/12))}});
const act={id:'act',name:'Upper A',start:now-6e5,end:0,notes:'',gymId:'g1',items:items([...UP,'cable-crunch'],52).map(i=>({...i,sets:i.sets.map(s=>({...s,done:false}))}))};
const b=await chromium.launch();const p=await b.newPage({viewport:{width:393,height:852},reducedMotion:'reduce',serviceWorkers:'block'});p.setDefaultTimeout(15000);
await p.goto(U);await p.locator('.quick').waitFor();
await p.evaluate(async a=>{const nm=(await indexedDB.databases())[0].name;const db=await new Promise(r=>{const q=indexedDB.open(nm);q.onsuccess=()=>r(q.result)});const t=db.transaction(['workouts','plans','gyms','kv'],'readwrite');for(const k of['workouts','plans','gyms'])a[k].forEach(w=>t.objectStore(k).put(w));t.objectStore('kv').put({key:'settings',value:{lastBackup:Date.now()}});t.objectStore('kv').put({key:'active',value:a.act});await new Promise(r=>t.oncomplete=r);db.close()},{workouts:ws,act,plans:[{id:'pu',name:'Upper A',folder:'',order:1,notes:'',items:items(UP,0)},{id:'pl',name:'Lower',folder:'',order:2,notes:'',items:items(LOW,0)}],gyms:[1,2,3].map(i=>({id:'g'+i,name:'Gym '+i,bar:20,plates:[20,10,5]}))});
await p.reload();await p.locator('.plan').first().waitFor();
const c=await p.context().newCDPSession(p);await c.send('Performance.enable');await c.send('Emulation.setCPUThrottlingRate',{rate:4});
const m=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];const out={};
const open=async(name,hash,sel)=>{const t=[];for(let k=0;k<5;k++){await p.evaluate(()=>{location.hash='#/settings'});await p.locator('.swatches').waitFor();await p.waitForTimeout(100);
 t.push(await p.evaluate(([h,s])=>new Promise(r=>{const t0=performance.now();const f=()=>document.querySelector(s)?requestAnimationFrame(()=>setTimeout(()=>r(performance.now()-t0))):requestAnimationFrame(f);location.hash=h;requestAnimationFrame(f)}),[hash,sel]))}out['otwarcie: '+name]=Math.round(med(t))};
await open('Trening','#/','.plan');await open('Historia','#/history','.session');await open('Postępy','#/progress','.muscles, .total');await open('Ćwiczenia','#/exercises','.list .line');await open('ćwiczenie','#/exercises/bench-press-barbell','.chart');await open('trwający trening','#/active','.item');
await p.waitForTimeout(700);let x=await m();await p.waitForTimeout(8000);let y=await m();out['trening w tle, ms pracy na sekundę']=+((y.TaskDuration-x.TaskDuration)/8*1000).toFixed(1);out['  w tym skrypty']=+((y.ScriptDuration-x.ScriptDuration)/8*1000).toFixed(1);
const tap=async(name,label)=>{const t=[];for(let k=0;k<7;k++){t.push(await p.evaluate(l=>new Promise(r=>{const e=[...document.querySelectorAll('button')].find(b=>b.ariaLabel===l);const t0=performance.now();e.click();requestAnimationFrame(()=>setTimeout(()=>r(performance.now()-t0)))}),label));await p.waitForTimeout(120)}out[name]=Math.round(med(t))};
await tap('stuknięcie +','More weight');await tap('zatwierdzenie serii','Complete set 1');
console.log(JSON.stringify(out,null,1));await b.close();process.exit()
