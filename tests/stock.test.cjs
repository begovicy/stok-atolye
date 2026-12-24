const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../stock.js');
const p={sku:'A01',name:'Kablo',min:3};
test('ledger replays receipts and issues without mutation',()=>{let a=S.addProduct(S.empty(),p);let b=S.move(a,'A01',7,'in','2026-12-24','Alim');let c=S.move(b,'A01',5,'out','2026-12-24','Satis');assert.equal(S.summary(c)[0].qty,2);assert.equal(S.summary(c)[0].low,true);assert.equal(S.summary(a)[0].qty,0);assert.equal(b.moves.length,1)});
test('rejects negative balance atomically',()=>{let a=S.addProduct(S.empty(),p);assert.throws(()=>S.move(a,'A01',1,'out','2026-12-24',''));assert.equal(a.moves.length,0)});
test('rejects duplicate SKU and invalid fields',()=>{let a=S.addProduct(S.empty(),p);assert.throws(()=>S.addProduct(a,{...p,sku:'a01'}));assert.throws(()=>S.addProduct(a,{sku:'=X',name:'X',min:1}));assert.throws(()=>S.addProduct(a,{...p,sku:'B',min:1.5}));assert.throws(()=>S.move(a,'A01',1.1,'in','2026-12-24',''));assert.throws(()=>S.move(a,'A01',1,'in','2026-02-30',''));assert.throws(()=>S.move(a,'missing',1,'in','2026-12-24',''))});
test('restores validated backups and rejects impossible history',()=>{let a=S.move(S.addProduct(S.empty(),p),'A01',5,'in','2026-12-24','');assert.deepEqual(S.restore(JSON.stringify(a)),a);let bad=JSON.parse(JSON.stringify(a));bad.moves[0].kind='out';assert.throws(()=>S.restore(JSON.stringify(bad)));assert.throws(()=>S.restore('{"version":2}'))});
test('CSV quotes and neutralizes spreadsheet formulas',()=>{let a=S.addProduct(S.empty(),{sku:'Q1',name:'=SUM(1,2)',min:0});assert.match(S.csv(a),/"'=SUM\(1,2\)"/)});
test('stock movements follow recorded order; dates are descriptive',()=>{let a=S.move(S.addProduct(S.empty(),p),'A01',4,'in','2026-12-24','');a=S.move(a,'A01',3,'out','2026-12-01','');assert.equal(S.summary(a)[0].qty,1)});


test('replenishment lists exact shortages without modifying the ledger',()=>{
 let a=S.addProduct(S.empty(),p);a=S.addProduct(a,{sku:'B02',name:'B',min:2});a=S.addProduct(a,{sku:'C03',name:'C',min:5});
 a=S.move(a,'A01',1,'in','2026-12-24','');a=S.move(a,'B02',2,'in','2026-12-24','');a=S.move(a,'C03',9,'in','2026-12-24','');
 assert.deepEqual(S.replenishment(a),[{sku:'A01',name:'Kablo',qty:1,min:3,needed:2}]);
 assert.deepEqual(S.replenishment(a,2).map(p=>[p.sku,p.needed]),[['A01',5],['B02',2],['C03',1]]);
 assert.throws(()=>S.replenishment(a,0));assert.throws(()=>S.replenishment(a,1.5));
 assert.equal(S.summary(a)[0].qty,1);
});
test('replenishment target cannot exceed stock capacity',()=>{
 let a=S.addProduct(S.empty(),{sku:'A',name:'A',min:1000000000});
 assert.equal(S.replenishment(a,3)[0].needed,1000000000);
});
