const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../stock.js');
const day='2026-12-24';
function fixture(){let d=S.addProduct(S.empty(),{sku:'A',name:'Alpha',min:1});d=S.addProduct(d,{sku:'B',name:'Beta',min:0});d=S.move(d,'A',10,'in',day);d=S.move(d,'B',4,'in',day);return S.move(d,'A',3,'out',day)}
test('product history has original sequence and running balances',()=>{
 const d=fixture();assert.deepEqual(S.history(d,'a').map(x=>[x.sequence,x.balance,x.kind]),[[1,10,'in'],[3,7,'out']]);assert.throws(()=>S.history(d,'C'));
});
test('count adjustment appends only the necessary delta and preserves prior moves',()=>{
 const d=fixture();const a=S.adjustCount(d,'A',5,day,'Shelf count');
 assert.equal(a.moves.length,4);assert.deepEqual(a.moves.slice(0,3),d.moves);assert.equal(a.moves[3].kind,'out');assert.equal(a.moves[3].qty,2);assert.equal(a.moves[3].note,'Count: Shelf count');assert.equal(S.summary(a)[0].qty,5);
 assert.deepEqual(S.adjustCount(a,'A',5,day,'Same'),a);assert.equal(S.summary(S.adjustCount(a,'A',9,day,'Count'))[0].qty,9);
 assert.deepEqual(S.restore(JSON.stringify(a)),a);
});
test('count adjustment validates input even when unchanged',()=>{
 const d=fixture();for(const qty of [-1,1.5,1000000001])assert.throws(()=>S.adjustCount(d,'A',qty,day,'Count'));
 assert.throws(()=>S.adjustCount(d,'A',7,'2026-02-30','Count'));assert.throws(()=>S.adjustCount(d,'A',7,day,''));assert.equal(d.moves.length,3);
});

test('stock health uses disjoint empty, critical and healthy buckets',()=>{
 const Stock=require('../stock.js');
 let db=Stock.empty();
 for(const [sku,min,qty] of [['A',0,0],['B',5,5],['C',2,3]]){
  db=Stock.addProduct(db,{sku,name:sku,min});
  if(qty)db=Stock.move(db,sku,qty,'in','2027-01-01');
 }
 assert.deepEqual(Stock.health(db),{empty:1,critical:1,healthy:1,total:3});
 assert.deepEqual(Stock.health(Stock.empty()),{empty:0,critical:0,healthy:0,total:0});
});

test('batch movements validate sequentially and commit as a complete immutable plan',()=>{
 const S=require('../stock.js');let d=S.addProduct(S.empty(),{sku:'A',name:'A',min:2});
 const result=S.batchPlan(d,'A;in;10\nA;out;7','2027-01-01');
 assert.equal(result.db.moves.length,2);assert.equal(result.preview[1].before,10);assert.equal(result.preview[1].after,3);assert.equal(d.moves.length,0);
 for(const bad of ['A;in;10\nA;out;11','A;out;1\nA;in;1','X;in;1','A;in;1.5','A;in;0','A;in;1;extra'])assert.throws(()=>S.batchPlan(d,bad,'2027-01-01'));
 assert.equal(d.moves.length,0);
});
test('product edits preserve stable SKU and previous events',()=>{
 const S=require('../stock.js');let d=S.addProduct(S.empty(),{sku:'A',name:'A',min:1});d=S.move(d,'A',2,'in','2027-01-01');
 const next=S.updateProduct(d,'a',{name:'New',min:3});
 assert.deepEqual(next.moves,d.moves);assert.equal(S.summary(next)[0].low,true);assert.equal(d.products[0].name,'A');
 assert.throws(()=>S.updateProduct(d,'A',{sku:'B'}));assert.throws(()=>S.updateProduct(d,'X',{min:1}));
});
