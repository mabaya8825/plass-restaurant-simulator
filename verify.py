import json
from pathlib import Path
p=Path(__file__).resolve().parent/'data'
days=json.loads((p/'daily.json').read_text())
assets=json.loads((p/'assets.json').read_text())
loans=json.loads((p/'loans.json').read_text())
count=0; guests=0; journal_count=0
for f in sorted((p/'months').glob('*.json')):
    m=json.loads(f.read_text())
    for r in m['receipts']:
        assert sum(x['total'] for x in r['items'])==r['subtotal']
        assert r['subtotal']-r['discount']-r['refund']==r['net_sales']
        assert r['net_sales']+r['tax']+r['tip']==r['total']
        assert r['ordered_at']<=r['paid_at']
        assert '11:00:00'<=r['ordered_at'][11:]<=r['paid_at'][11:]<='23:00:00'
        count+=1;guests+=r['guests']
    for j in m['journal']:
        assert sum(x[1] for x in j['lines'])==0
        journal_count+=1
assert count==sum(d['receipts'] for d in days)
assert guests==sum(d['guests'] for d in days)
for d in days:assert sum(d['balances'].values())==0
for a in assets:assert 0<=a['depreciation']<=a['cost']
for l in loans:assert l['principal']-sum(x['principal'] for x in l['payments'])==l['balance']
print(f'PASS: {count:,} receipts, {guests:,} guests, {journal_count:,} balanced journal entries, {len(days):,} balanced daily trial balances, {len(assets)} asset records, {len(loans)} reconciled loans.')

# Employee subledger, receipt assignment, tips and wage settlement.
from collections import defaultdict, Counter
index=json.loads((p/'employees.json').read_text())
records={e['id']:json.loads((p/'employees'/f"{e['id']}.json").read_text()) for e in index}
staff_by_day=defaultdict(lambda:defaultdict(int)); shifts={}
payments=defaultdict(int); direct=defaultdict(int); payroll_invoices={}
for e in records.values():
    for r in e['shifts']:
        assert r['date']>=e['hire'] and (e['separation'] is None or r['date']<e['separation'])
        assert r['rate']==e['rate']
        import datetime as dt
        if r['hours']:assert dt.date.fromisoformat(r['date']).weekday() in e['workdays'] and r['clock_in'][11:16]==e['shift_start'] and r['clock_out'][11:16]==e['shift_end']
        assert r['tips']==r['direct_tips']+r['crew_tips']
        if r['clock_in']:
            import datetime as dt
            assert (dt.datetime.fromisoformat(r['clock_out'])-dt.datetime.fromisoformat(r['clock_in'])).total_seconds()/3600==r['hours']
        if e['type']=='hourly':assert r['gross']==r['regular_hours']*e['rate']+round(r['overtime_hours']*e['rate']*1.5)
        assert (e['id'],r['date']) not in shifts
        shifts[e['id'],r['date']]=r
        for k in ['gross','tips','direct_tips','crew_tips','employer_burden']:staff_by_day[r['date']][k]+=r[k]
    for r in e['payments']:payments[r['invoice']]+=r['gross']+r['employer_burden']
    for k in ['gross','tips','direct_tips','crew_tips','employer_burden']:
        assert sum(r[k] for r in e['shifts'])==sum(r[k] for r in e['payments'])
for f in sorted((p/'months').glob('*.json')):
    m=json.loads(f.read_text())
    for r in m['receipts']:
        assert r['server_tip']==r['tip']//2 and r['crew_tip']==r['tip']-r['server_tip']
        assert records[r['server_id']]['role']=='Server'
        shift=shifts[r['server_id'],r['ordered_at'][:10]]
        assert shift['clock_in']<=r['ordered_at']<=r['paid_at']<=shift['clock_out']
        direct[r['server_id'],r['ordered_at'][:10]]+=r['server_tip']
    for b in m['bills']:
        if b['category']=='Payroll':payroll_invoices[b['id']]=b['amount']
assert dict(payments)==payroll_invoices
for key,r in shifts.items():assert r['direct_tips']==direct[key]
for d in days:
    a=staff_by_day[d['date']]
    assert a['gross']==d['movement']['Wages']
    assert a['employer_burden']==d['movement']['Payroll burden']
    assert a['tips']==d['tips']
    slots=Counter(e['position_id'] for e in index if e['hire']<=d['date'] and (e['separation'] is None or e['separation']>d['date']))
    assert len(slots)==38 and set(slots.values())=={1}
print(f'PASS: {len(records)} employee profiles, 38 stable positions, {len(shifts):,} time/earnings records; {len(payroll_invoices)} payroll settlements, all wages, tip distributions, and employer burden reconcile.')

m=json.loads((p/'manifest.json').read_text());assert abs(sum(x[2] for x in m['tip_probabilities'])-100)<1e-9;assert abs(sum(x[2] for x in m['holiday_tip_probabilities'])-100)<1e-9
print('PASS: both tip distributions sum to 100%, all receipts inside operating hours and employee time records match recurring schedules.')

# Verify menu rollups reconcile exactly to all receipt line items at date/item granularity.
menu=json.loads((p/'menu.json').read_text())
names=[m['name'] for m in menu]; ids={n:i for i,n in enumerate(names)}
for year in range(2022,2029):
    exact=defaultdict(int)
    for f in sorted((p/'months').glob(f'{year}-*.json')):
        for r in json.loads(f.read_text())['receipts']:
            seen=set()
            for item in r['items']:
                i=ids[item['name']]; date=r['paid_at'][:10]
                for k,v in enumerate([item['quantity'],int(i not in seen),item['total'],item['cost']]):exact[date,i,k]+=v
                seen.add(i)
    compact=json.loads((p/'menu_sales'/f'{year}.json').read_text())
    assert compact['items']==names
    built={(d['date'],i,k):v for d in compact['days'] for i,*vals in d['items'] for k,v in enumerate(vals)}
    assert built==dict(exact)
print('PASS: menu sales rollups match every item quantity, receipt occurrence, gross sale, and ingredient cost.')
