'use strict';
const $=id=>document.getElementById(id),KEY='begovic.stock-atolye.v1';
const fmt=new Intl.NumberFormat('tr-TR');
let db=Stock.empty(),stored=null,blocked=false,batchDraft=null;
function message(s,error=false){$('message').textContent=s;$('message').classList.toggle('error',error)}
try{stored=localStorage.getItem(KEY);if(stored!==null)db=Stock.restore(stored)}catch(e){blocked=true;message('Yerel kayıt okunamadı. Mevcut kayıt korunuyor; geçerli yedek açın.',true)}
function commit(next,recover=false){
 if(blocked&&!recover)throw Error('Önce geçerli yedeği açın.');
 if(localStorage.getItem(KEY)!==stored)throw Error('Başka sekmede kayıt değişti. Sayfayı yenileyin.');
 const raw=JSON.stringify(next);if(raw.length>2500000)throw Error('Yerel kayıt boyut sınırı.');
 localStorage.setItem(KEY,raw);stored=raw;db=next;blocked=false;invalidateBatch();render();
}
function run(fn){try{fn()}catch(e){message(e.message,true)}}
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function tableRow(parent,cells){const tr=el('tr');for(const c of cells)tr.append(c);parent.append(tr)}
function emptyRow(parent,count,text){const td=el('td',text,'muted');td.colSpan=count;tableRow(parent,[td])}
function render(){
 const rows=Stock.summary(db);$('products').textContent=fmt.format(rows.length);$('units').textContent=fmt.format(rows.reduce((a,p)=>a+p.qty,0));$('low').textContent=fmt.format(rows.filter(p=>p.low).length);$('moves').textContent=fmt.format(db.moves.length);
 renderHealth();
 const search=$('search').value.trim().toLocaleLowerCase('tr'),show=rows.filter(p=>($('filter').value==='all'||p.low)&&(!search||(p.sku+' '+p.name).toLocaleLowerCase('tr').includes(search))).sort((a,b)=>a.name.localeCompare(b.name,'tr'));
 const inv=$('inventory');inv.replaceChildren();for(const p of show){const name=el('td',p.name);name.append(el('small',p.sku));const tag=el('td');tag.append(el('span',p.low?'Kritik':'Normal',p.low?'tag low':'tag'));tableRow(inv,[name,el('td',fmt.format(p.qty),'num'),el('td',fmt.format(p.min)),tag])}if(!show.length)emptyRow(inv,4,'Gösterilecek ürün yok.');
 $('count').textContent=show.length+' / '+rows.length+' ürün';
 const plan=Stock.replenishment(db,Number($('target').value)),body=$('reorder');body.replaceChildren();
 for(const p of plan){const name=el('td',p.name);name.append(el('small',p.sku));tableRow(body,[name,el('td',fmt.format(p.qty)),el('td','+'+fmt.format(p.needed),'num')])}
 if(!plan.length)emptyRow(body,3,'Seçilen hedef için eksik stok yok.');
 $('reorder-total').textContent=fmt.format(plan.length)+' ürün · '+fmt.format(plan.reduce((a,p)=>a+p.needed,0))+' adet gerekli';
 const select=$('move-sku'),old=select.value;select.replaceChildren();for(const p of rows){const o=el('option',p.sku+' · '+p.name);o.value=p.sku;select.append(o)}if(rows.some(p=>p.sku===old))select.value=old;
 $('move-form').querySelector('button').disabled=!rows.length;
 const audit=$('audit-sku'),previous=audit.value;audit.replaceChildren();
 for(const p of rows){const o=el('option',p.sku+' · '+p.name);o.value=p.sku;audit.append(o)}
 if(rows.some(p=>p.sku===previous))audit.value=previous;
 renderAudit();
 const history=$('history');history.replaceChildren();for(const m of db.moves.slice(-100).reverse())tableRow(history,[el('td',m.day),el('td',m.sku),el('td',m.kind==='in'?'Giriş':'Çıkış'),el('td',(m.kind==='in'?'+':'−')+fmt.format(m.qty),'num'),el('td',m.note||'—')]);if(!db.moves.length)emptyRow(history,5,'Henüz hareket yok.');
}
function invalidateBatch(){
 batchDraft=null;$('batch-preview').replaceChildren();$('batch-commit').disabled=true;
 $('batch-summary').textContent='\u00d6nizleme gerekli';
}
$('batch-input').oninput=$('batch-day').oninput=invalidateBatch;
$('batch-form').onsubmit=e=>{e.preventDefault();invalidateBatch();run(()=>{
 const draft=Stock.batchPlan(db,$('batch-input').value,$('batch-day').value);
 for(const r of draft.preview)tableRow($('batch-preview'),[el('td',String(r.line)),el('td',r.sku),el('td',(r.kind==='in'?'+':'-')+fmt.format(r.qty)),el('td',fmt.format(r.before)),el('td',fmt.format(r.after))]);
 batchDraft={base:db,next:draft.db};$('batch-summary').textContent=fmt.format(draft.preview.length)+' ge\u00e7erli sat\u0131r';$('batch-commit').disabled=false;
})};
$('batch-commit').onclick=()=>run(()=>{
 if(!batchDraft||batchDraft.base!==db)throw Error('\u00d6nizleme gerekli');
 const count=batchDraft.next.moves.length-db.moves.length;
 commit(batchDraft.next);$('batch-input').value='';$('batch-summary').textContent=fmt.format(count)+' sat\u0131r kaydedildi';message(fmt.format(count)+' hareket kaydedildi.');
});
$('edit-product-form').onsubmit=e=>{e.preventDefault();run(()=>{
 commit(Stock.updateProduct(db,$('audit-sku').value,{name:$('edit-name').value,min:$('edit-min').valueAsNumber}));message('\u00dcr\u00fcn g\u00fcncellendi.');
})};
function renderHealth(){
 const h=Stock.health(db);let x=0;
 for(const key of ['empty','critical','healthy']){
  const w=h.total?600*h[key]/h.total:0;
  $(`health-${key}`).textContent=fmt.format(h[key]);
  const bar=$(`health-${key}-bar`);bar.setAttribute('x',String(x));bar.setAttribute('width',String(w));x+=w;
 }
}
function renderTrajectory(p,records){
 const line=$('trajectory-line'),minimum=$('trajectory-min'),summary=$('trajectory-summary');
 if(!p){line.setAttribute('d','');minimum.setAttribute('d','');summary.textContent='-';return}
 const values=[0,...records.map(m=>m.balance)],max=Math.max(1,p.min,...values);
 const y=v=>148-136*v/max,dx=576/Math.max(1,records.length);
 let d='M 12 '+y(0);
 records.forEach((m,i)=>{d+=' H '+(12+(i+1)*dx)+' V '+y(m.balance)});
 if(!records.length)d+=' H 588';
 line.setAttribute('d',d);minimum.setAttribute('d','M 12 '+y(p.min)+' H 588');
 summary.textContent=fmt.format(records.length)+' kayit | En yuksek: '+fmt.format(Math.max(...values))+' | Minimum: '+fmt.format(p.min)+' | Kesikli cizgi: minimum seviye';
 $('trajectory').setAttribute('aria-label',summary.textContent+' | Son stok: '+fmt.format(p.qty));
}
function renderAudit(){
 const code=$('audit-sku').value,body=$('audit-history');body.replaceChildren();
 const p=Stock.summary(db).find(p=>p.sku===code);
 $('count-form').querySelector('button').disabled=!p;
 $('audit-balance').textContent=p?fmt.format(p.qty):'—';
 $('edit-name').value=p?.name??'';$('edit-min').value=p?.min??'';$('edit-product-form').querySelector('button').disabled=!p;
 const records=p?Stock.history(db,code):[];
 renderTrajectory(p,records);
 for(const m of records.slice(-100).reverse())tableRow(body,[el('td',String(m.sequence)),el('td',m.day),el('td',(m.kind==='in'?'+':'−')+fmt.format(m.qty),'num'),el('td',fmt.format(m.balance),'num'),el('td',m.note||'—')]);
 if(!records.length)emptyRow(body,5,'Henüz hareket yok.');
 $('audit-total').textContent=fmt.format(records.length)+' hareket · son 100 kayıt';
}
$('audit-sku').onchange=()=>{$('count-qty').value='';$('count-note').value='';renderAudit()};
$('count-form').onsubmit=e=>{e.preventDefault();run(()=>{
 const next=Stock.adjustCount(db,$('audit-sku').value,$('count-qty').valueAsNumber,$('day').value,$('count-note').value);
 if(next.moves.length===db.moves.length){message('Sayım kayıtla uyumlu. Yeni hareket yok.');return}
 commit(next);e.target.reset();message('Sayım farkı yeni hareket olarak kaydedildi.');
})};
const now=new Date();$('day').value=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
$('batch-day').value=$('day').value;
$('search').oninput=render;$('filter').onchange=render;$('target').onchange=render;
$('product-form').onsubmit=e=>{e.preventDefault();run(()=>{commit(Stock.addProduct(db,{sku:$('sku').value,name:$('name').value,min:$('min').valueAsNumber}));e.target.reset();message('Ürün kaydedildi.')})};
$('move-form').onsubmit=e=>{e.preventDefault();run(()=>{commit(Stock.move(db,$('move-sku').value,$('qty').valueAsNumber,$('kind').value,$('day').value,$('note').value));$('qty').value='';$('note').value='';message('Hareket kaydedildi.')})};
function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
$('export-json').onclick=()=>run(()=>{if(blocked)throw Error('Geçersiz yerel kayıt: yedek oluşturulmadı.');download(JSON.stringify(db,null,2),'stok-atolye.json','application/json')});
$('export-csv').onclick=()=>run(()=>{if(blocked)throw Error('Geçersiz yerel kayıt.');download(Stock.csv(db),'stok-atolye.csv','text/csv;charset=utf-8')});
$('restore').onchange=async e=>{const f=e.target.files[0];try{if(!f)return;if(f.size>7500000)throw Error('Yedek çok büyük.');const next=Stock.restore(await f.text());if(confirm('Yedek mevcut çalışma alanını değiştirecek. Devam edilsin mi?')){commit(next,true);message('Yedek açıldı.')}}catch(err){message(err.message,true)}finally{e.target.value=''}};
$('sample').onclick=()=>run(()=>{if(db.products.length||db.moves.length||blocked)throw Error('Örnek veri yalnızca boş çalışma alanına eklenir.');let n=Stock.empty();for(const [sku,name,min,qty] of [['KBL-01','USB-C kablo',15,42],['ADP-02','Güç adaptörü',10,8],['KUT-03','Kargo kutusu',30,120],['ETK-04','Etiket rulosu',12,4]]){n=Stock.addProduct(n,{sku,name,min});n=Stock.move(n,sku,qty,'in',$('day').value,'Örnek açılış stoğu')}commit(n);message('Örnek veri yüklendi.')});
window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)message('Başka sekmede kayıt değişti. Kaydetmeden önce yenileyin.',true)});
render();
