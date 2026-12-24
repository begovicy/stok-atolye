(function(root){
'use strict';
const MAX=1000000000,MAX_PRODUCTS=500,MAX_MOVES=10000;
const fail=msg=>{throw new Error(msg)};
const empty=()=>({version:1,products:[],moves:[]});
const integer=(v,min=0,max=MAX)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function str(v,max,required=false){if(typeof v!=='string'||v.length>max||/[\u0000-\u001f\u007f]/.test(v)||required&&!v.trim())fail('Gecersiz metin');return v.trim()}
function sku(v){v=str(v,32,true).toUpperCase();if(!/^[A-Z0-9][A-Z0-9._-]{0,31}$/.test(v))fail('Gecersiz stok kodu');return v}
function product(p){if(!p||typeof p!=='object'||!integer(p.min))fail('Gecersiz minimum stok');return {sku:sku(p.sku),name:str(p.name,100,true),min:p.min}}
function date(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail('Gecersiz tarih');return v}
function event(code,qty,kind,day,note){if(!integer(qty,1)||!['in','out'].includes(kind))fail('Gecersiz hareket');return {sku:sku(code),qty,kind,day:date(day),note:str(note,160)}}
function replay(db){
 if(!db||db.version!==1||!Array.isArray(db.products)||!Array.isArray(db.moves)||db.products.length>MAX_PRODUCTS||db.moves.length>MAX_MOVES)fail('Gecersiz yedek');
 const map=new Map(),products=[],moves=[];
 for(const raw of db.products){const p=product(raw);if(map.has(p.sku))fail('Stok kodu zaten var');map.set(p.sku,{...p,qty:0});products.push(p)}
 for(const raw of db.moves){if(!raw||typeof raw!=='object')fail('Gecersiz hareket');const m=event(raw.sku,raw.qty,raw.kind,raw.day,raw.note);const p=map.get(m.sku);if(!p)fail('Urun bulunamadi');const next=p.qty+(m.kind==='in'?m.qty:-m.qty);if(!integer(next))fail('Stok yetersiz veya limit asildi');p.qty=next;moves.push(m)}
 return {db:{version:1,products,moves},rows:[...map.values()].map(p=>({...p,low:p.qty<=p.min}))};
}
function addProduct(db,p){return replay({...db,products:[...db.products,p]}).db}
function move(db,code,qty,kind,day,note=''){return replay({...db,moves:[...db.moves,event(code,qty,kind,day,note)]}).db}
function restore(text){if(typeof text!=='string'||text.length>2500000)fail('Yedek boyutu limit disinda');return replay(JSON.parse(text)).db}
const summary=db=>replay(db).rows;
function quote(v){let s=String(v);if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function csv(db){return '\uFEFF'+[['SKU','Urun','Stok','Minimum','Durum'],...summary(db).map(p=>[p.sku,p.name,p.qty,p.min,p.low?'Dusuk':'Normal'])].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n'}
function replenishment(db,multiplier=1){
 if(!integer(multiplier,1,3))fail('Gecersiz hedef carpani');
 return summary(db).map(({sku,name,qty,min})=>({sku,name,qty,min,needed:Math.max(0,Math.min(MAX,min*multiplier)-qty)})).filter(p=>p.needed>0);
}
function history(db,code){
 const validated=replay(db),key=sku(code);
 if(!validated.rows.some(p=>p.sku===key))fail('Urun bulunamadi');
 let balance=0;const records=[];
 validated.db.moves.forEach((m,i)=>{if(m.sku===key){balance+=m.kind==='in'?m.qty:-m.qty;records.push({...m,sequence:i+1,balance})}});
 return records;
}
function adjustCount(db,code,count,day,reason){
 if(!integer(count))fail('Gecersiz sayim miktari');
 date(day);reason=str(reason,153,true);
 const validated=replay(db),p=validated.rows.find(p=>p.sku===sku(code));
 if(!p)fail('Urun bulunamadi');
 const delta=count-p.qty;
 return delta?move(validated.db,p.sku,Math.abs(delta),delta>0?'in':'out',day,'Count: '+reason):validated.db;
}
function health(db){
 const rows=summary(db),empty=rows.filter(p=>p.qty===0).length,critical=rows.filter(p=>p.qty>0&&p.low).length;
 return {empty,critical,healthy:rows.length-empty-critical,total:rows.length};
}
const api={empty,addProduct,move,restore,summary,csv,replenishment,history,adjustCount,health};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Stock=api;
})(typeof globalThis==='undefined'?this:globalThis);
