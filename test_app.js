/* Node-only rendering smoke test; no browser/native DOM required. */
const vm=require('node:vm'), fs=require('node:fs'), path=require('node:path'), assert=require('node:assert');
const node=()=>({innerHTML:'',classList:{add(){},remove(){}},querySelectorAll(){return[]},addEventListener(){},dataset:{}});
const app=node(), nav=node(), menu=node(), backdrop=node();
const screen={'#app':app,'#drawer':nav,'#menuBtn':menu,'#backdrop':backdrop};
const context=vm.createContext({document:{querySelector:s=>screen[s]||null},fetch:async file=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(__dirname,file),'utf8'))}),Intl,Date,console,window:{scrollTo(){}},setInterval(){},navigator:{clipboard:{writeText(){}}}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'app.js'),'utf8'),context);
(async()=>{
  await new Promise(r=>setTimeout(r,50));
  const run=async(code,phrase)=>{await vm.runInContext(code,context);assert(app.innerHTML.includes(phrase),app.innerHTML.slice(0,250));assert(!app.innerHTML.includes('Cannot read properties'));};
  await run('page=0;render()','The Willow Kitchen & Grill');
  await run("year=2025;resetPeriod();periodStart='2025-04-01';periodEnd='2025-06-30';page=4;render()",'Principal paid in range');
  await run('page=5;render()','Cash movement');
  await run('page=7;employeeId=null;render()','Employee directory');
  await run("employeeId='E-001';render()",'View W-2-style annual earnings statement');
  await run("employeeId='E-010';employeeStatement=true;render()",'Payroll — employer-paid wages');
  assert(app.innerHTML.includes('Tips — customer-paid gratuities'));
  assert(app.innerHTML.includes('Monthly earnings breakdown'));
  const annual=await vm.runInContext("(async()=>{let e=await loadEmployee('E-010');return {w:sum(e.payments.filter(r=>r.date.startsWith('2025')),'gross'),t:sum(e.shifts.filter(r=>r.date.startsWith('2025')),'tips')}})()",context);
  const usd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n/100);
  assert(app.innerHTML.includes(usd(annual.w)));assert(app.innerHTML.includes(usd(annual.t)));assert(app.innerHTML.includes(usd(annual.w+annual.t)));
  await run("employeeStatement=false;render()",'Daily time & earnings');
  await run("page=6;day='2025-04-01';receiptView='month';mode='customer';render()",'Customer Receipts');
  assert(app.innerHTML.includes('receiptYear'));assert(app.innerHTML.includes('receiptMonth'));assert(app.innerHTML.includes('4/1/2025'));assert(app.innerHTML.includes('Tuesday'));assert(app.innerHTML.includes('total collected'));assert(app.innerHTML.includes('rc-dollar'));assert(!app.innerHTML.includes('Vendor invoices'));assert(!app.innerHTML.includes('Daily transaction counts'));
  await run("receiptView='daily';render()",'Served by');assert(app.innerHTML.includes('Back to month'));assert(app.innerHTML.includes('Go to receipt'));
  await run("page=16;mode='vendor';render()",'Vendor Invoices &amp; Journal');assert(app.innerHTML.includes('Purchase / expense invoice'));
  const april=await vm.runInContext("(async()=>{let m=await month('2025-04-01'),rows=transactionMonthRows(m,'2025-04');return {n:rows.length,customer:sum(rows,'customer'),vendor:sum(rows,'vendor'),expectedCustomer:m.receipts.length,expectedVendor:m.bills.length,receiptTotal:sum(rows,'receiptTotal'),expectedTotal:sum(m.receipts,'total'),complete:rows.every(r=>r.complete)}})()",context);
  assert.equal(april.n,30);assert.equal(april.customer,april.expectedCustomer);assert.equal(april.vendor,april.expectedVendor);assert.equal(april.receiptTotal,april.expectedTotal);assert(april.complete);
  const current=await vm.runInContext("(async()=>{let oldToday=today,oldNow=now;today='2026-12-15';now='2026-12-15T16:00:00';let m=await month(today),rows=transactionMonthRows(m,'2026-12'),result={n:rows.length,completed:rows.filter(r=>r.complete).length,visible:rows.filter(r=>r.visible).length,total:sum(rows,'customer'),expected:m.receipts.filter(r=>r.paid_at<=now).length,totalDollars:sum(rows,'receiptTotal'),expectedDollars:sum(m.receipts.filter(r=>r.paid_at<=now),'total'),future:rows.filter(r=>!r.visible).every(r=>r.customer===0&&r.vendor===0)};today=oldToday;now=oldNow;return result})()",context);
  assert.equal(current.n,31);assert.equal(current.completed,14);assert.equal(current.visible,15);assert.equal(current.total,current.expected);assert.equal(current.totalDollars,current.expectedDollars);assert(current.future);

  await run('page=8;render()','Year-end worksheet');
  await run('page=13;render()','Closing inventory');
  await run('page=2;render()','Save menu image');assert(!app.innerHTML.includes('Units sold'));assert(app.innerHTML.includes('Starters &amp; Sides'));
  await run('willowPage=1;render()','Prime ribeye steak');await run('willowPage=2;render()','Bottle of wine');
  await run("page=15;salesScope='current';render()",'Monthly seasonality');
  assert(app.innerHTML.includes('Customer tipping probabilities'));assert(app.innerHTML.includes('Popularity ranking'));assert(app.innerHTML.includes('Annual history'));
  await run("salesScope='all';render()",'All available history');assert(app.innerHTML.includes('2022'));
  await run("salesScope='selected';year=2025;periodStart='2025-04-01';periodEnd='2025-06-30';salesCategory='Entrée';salesItem='0';render()",'2025-04-01 to 2025-06-30');assert(app.innerHTML.includes('Prime ribeye steak'));
  assert(!app.innerHTML.includes('2028 (YTD)'));

  await run("page=14;day='2025-04-04';render()",'Friday');
  assert(app.innerHTML.includes('Recurring week'));assert(app.innerHTML.includes('11 AM–11 PM'));
  await run("day='2025-04-07';render()",'Monday');
  console.log('PASS: rendering smoke test for welcome, custom-date loans, financials, payroll, employee profiles, receipts, taxes, and inventory.');
})().catch(e=>{console.error(e);process.exitCode=1});
