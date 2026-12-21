import {useState} from 'react';
import {titleOf,rankOf,ranks,renown,declareWar,matches,FACTION_TYPES,normalizeWorld,COLS,ROWS} from './engine';

export function bio(p,w,change){
  const option=(field,label,values)=><label>{label} <select value={p[field]||""} onChange={e=>{p[field]=e.target.value;change()}}><option value="">Default</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>;
  return <div className="chron">
    <b>{titleOf(p)} · Fame {renown(p)}/100 · {p.coins||0} coins</b>
    <p>{p.subspecies} {p.refugee&&"Refugee from "+p.refugee} {p.strain&&p.sick&&p.strain.name} {w.buildings.find(b=>b.id===p.property)?.name}</p>
    {option("legend","Destiny",["Hero","Villain","Citizen"])}
    <small>Heroes heal yearly. Villains hit harder and frighten neighbors.</small>
    {["guard","ruler"].includes(p.role)&&<><b>{ranks[rankOf(p)]}</b> {option("engine","Siege weapon",["Ram","Catapult","Cannon"])}</>}
  </div>;
}
export const defaults={pause:"p",cinema:"c",undo:"z",redo:"y",save:"k"};
export const plague={name:"Red Mist",severity:5,spread:15,symptom:"Fever",target:""};
export function cast(w,tool,x,y,r,d){
  const damage={bomb:90,megabomb:200,star:180,quake:45,fire:30,lightning:85};
  const radius={bomb:3.5,megabomb:7,star:6,quake:8,fire:2.5,lightning:2,plague:5}[tool]||r;
  for(const p of w.people)if(matches(p,d.target)&&Math.hypot(x-p.x,y-p.y)<=radius){
    if(tool==="plague"){p.strain={...d};p.sick=true}
    else if(tool==="remedy"){p.curse=null;p.sick=false;delete p.strain}
    else if(tool==="frost")p.hunger=Math.max(0,p.hunger-25);
    else if(damage[tool]){p.health-=damage[tool];p.deathCause=tool}
    else p.curse=tool==="wolfcurse"?"wolf":tool;
  }
}
export function deskSearch(w){
  return Object.entries({faction:w.factions,city:w.cities,person:w.people,creature:w.creatures,building:w.buildings,vehicle:w.vehicles}).flatMap(([type,list])=>list.map(item=>({type,item})));
}
export function Desk({w,open,refresh,d,setD,keys,setKeys,watch,setWatch,cinema,undo,redo,restore,backups}){
  const [query,search]=useState(""),[realm,select]=useState("");
  const f=w.factions.find(q=>q.id===realm);
  const field=(key,val)=>setD({...d,[key]:val});
  const rows=deskSearch(w).filter(({item})=>query?item.name?.toLowerCase().includes(query.toLowerCase()):item.favorite);
  return <div className="chron">
    <button onClick={undo}>Undo</button><button onClick={redo}>Redo</button>
    <button onClick={cinema}>Cinema</button><button onClick={()=>setWatch(!watch)}>{watch?"Stop spectator":"Spectator"}</button>
    <details open={undefined}><summary>Search & favorites</summary>
    <input placeholder="Search names" value={query} onChange={e=>search(e.target.value)}/>
    <div style={{maxHeight:210,overflow:"auto"}}>{rows.map(({item,type})=><div key={type+item.id}><button onClick={()=>{item.favorite=!item.favorite;refresh()}}>{item.favorite?"★":"☆"}</button><button onClick={()=>open(type,item)}>{item.name} · {type}</button></div>)}</div></details>
    <details><summary>Divine commandments</summary>
    <select value={realm} onChange={e=>select(e.target.value)}><option value="">Choose kingdom</option>{w.factions.filter(a=>!a.fallen).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
    {f&&<select value={f.command||""} onChange={e=>{
      const target=w.cities.find(c=>c.id===e.target.value);
      if(target&&target.factionId!==f.id){if(!w.laws.wars)return alert("Enable wars first");if(f.relations[target.factionId]>=-35||f.relations[target.factionId]==null)declareWar(w,f.id,target.factionId)}
      f.command=e.target.value;refresh();
    }}><option value="">No command</option>{w.cities.map(c=><option key={c.id} value={c.id}>{c.factionId===f.id?"Protect":"Conquer"} {c.name}</option>)}</select>}
    <small>Conquest declares war. Canceling orders leaves treaties unchanged.</small></details>
    <details><summary>Disasters & disease</summary>
    <select value={d.target} onChange={e=>field("target",e.target.value)}><option value="">Everyone</option>{Object.entries(FACTION_TYPES).map(([id,a])=><option key={id} value={id}>{a.name}</option>)}{w.factions.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
    <small>Filtered calamities hit matching citizens only, sparing terrain. Filtered freeze drains hunger. Select Plague to release this strain.</small>
    <input maxLength={32} value={d.name} onChange={e=>field("name",e.target.value)}/>
    <select value={d.symptom} onChange={e=>field("symptom",e.target.value)}>{["Fever","Exhaustion","Despair"].map(x=><option key={x}>{x}</option>)}</select>
    {["severity","spread"].map(k=><label key={k}>{k} {d[k]}{k==="spread"?"%":""}<input type="range" min="0" max={k==="severity"?25:100} value={d[k]} onChange={e=>field(k,+e.target.value)}/></label>)}</details>
    <details><summary>Records & achievements · {w.badges?.length||0}/7</summary>
    {Object.entries(w.records||{}).map(([k,r])=><p key={k}>{k} · {r.name} ({r.value})</p>)}{w.badges?.join(" • ")}</details>
    <details><summary>Shortcuts</summary>{Object.entries(keys).map(([k,v])=><label key={k}>{k} <input readOnly value={v} onKeyDown={e=>{const key=e.key.toLowerCase();if(/^[a-z0-9]$/.test(key)&&!"wasd".includes(key)&&!Object.values(keys).includes(key)){const next={...keys,[k]:key};setKeys(next);localStorage.setItem("wfKeys",JSON.stringify(next))}}}/></label>)}<small>Focus a field and press an unused letter or digit.</small></details>
    <details><summary>Backups & world files</summary>
    {backupButtons(backups,restore)}
    <button onClick={()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(w)],{type:"application/json"}));a.download="Forge-"+w.year+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}}>Export world</button>
    <label>Import replaces current play<input type="file" accept=".json" onChange={async e=>{try{
      const file=e.target.files[0];if(!file||file.size>50000000)throw Error();
      const a=JSON.parse(await file.text());
      if(!Array.isArray(a.tiles)||a.tiles.length!==COLS*ROWS||!a.laws||!Array.isArray(a.people)||!a.factions||!Number.isFinite(a.ticks))throw Error();
      if(confirm("Replace current world? Save first to keep unsaved changes."))restore(normalizeWorld(a))
    }catch{alert("Invalid World Forge file")}}}/></label></details>
  </div>
}
export function backupButtons(list,restore){
  return list.map(b=><button key={b.key} onClick={async()=>{if(confirm("Restore backup and replace current play?"))restore(await vault(b.key))}}>Restore Y{b.year} · {new Date(b.savedAt).toLocaleTimeString()}</button>)
}
export function vault(key,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("forgeArchive",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("worlds");
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction("worlds",value===undefined?"readonly":"readwrite"),store=tx.objectStore("worlds");
      const op=value===undefined?store.get(key):store.put(value,key);
      tx.oncomplete=()=>{db.close();resolve(op.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
