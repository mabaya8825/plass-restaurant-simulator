"""Synthetic employee roster, fixed compensation, shifts, tip pool, payroll register."""
import calendar, datetime as dt, json, random
from collections import defaultdict
from pathlib import Path

ROLE_SPECS = [
    ('General manager',1,'salary',6800000,0),
    ('Head chef',1,'salary',5800000,0),
    ('Shift supervisor',4,'hourly',2300,0),
    ('Line cook',6,'hourly',2050,0),
    ('Prep cook',4,'hourly',1800,0),
    ('Dishwasher',4,'hourly',1700,0),
    ('Server',8,'hourly',1650,1.0),
    ('Bartender',4,'hourly',1850,1.0),
    ('Host / busser',6,'hourly',1650,.45),
]
FIRST = ['Avery','Jordan','Maya','Dylan','Sofia','Elijah','Naomi','Liam','Jasmine','Caleb','Nina','Mateo','Priya','Owen','Tessa','Isaac','Ari','Leah','Noah','Camila','Julian','Mila','Riley','Evan','Lena','Miles','Zoe','Daniel','Layla','Theo','Hana','Adrian','Sam','Ivy','Alex','Rowan','Jules','Dara','Emery','Sage','Morgan','Casey','Robin','Jamie','Rory','Finley','Taylor','Blair','Quinn','Reese']
LAST = ['Bennett','Reyes','Park','Rivera','Chen','Fields','Santos','Patel','Brooks','Nguyen','Hayes','Cruz','Carter','Davis','Morales','Reed','Kim','Garcia','Khan','Price','Young','Hill','Torres','Wong','Miller','Flores','Hughes','Clark','Bell','Salazar']

def divide(total, pairs):
    """Integer cent allocation; final remainder goes to largest fractions."""
    if not total: return {k:0 for k,w in pairs}
    denom=sum(w for k,w in pairs)
    if not denom: raise ValueError('Cannot allocate without weights')
    raw=[(k,total*w/denom) for k,w in pairs]
    result={k:int(v) for k,v in raw}
    for k,v in sorted(raw,key=lambda kv:kv[1]%1,reverse=True)[:total-sum(result.values())]:
        result[k]+=1
    return result

class Payroll:
    def __init__(self,start,end,seed):
        self.start=start; self.end=end; self.rng=random.Random(seed+9091)
        self.people=[]; self.slots=[]; self.weekly=defaultdict(int); self.week=None; self.pending=defaultdict(list)
        used=set()
        self.used=used
        for role,count,typ,rate,tip in ROLE_SPECS:
            for n in range(count):
                # Every permanent position has a recurring schedule inherited by replacements.
                if typ=='salary':
                    workdays=[0,1,2,3,4] if role=='General manager' else [2,3,4,5,6]
                    shift_start=9
                else:
                    workdays=[0,1,2,3] if n<count//2 else [4,5,6]
                    shift_start=10 if (n%(count//2))%2==0 else 15
                # Stable positions, occasional replacement of hourly crew.
                dates=[start]
                if typ=='hourly' and self.rng.random()<.52:
                    dates.append(start+dt.timedelta(days=self.rng.randint(430,2180)))
                if typ=='hourly' and len(dates)>1 and dates[-1]+dt.timedelta(days=600)<end and self.rng.random()<.18:
                    dates.append(dates[-1]+dt.timedelta(days=self.rng.randint(300,600)))
                dates=[d for d in dates if d<=end]
                slot=[]
                for i,d in enumerate(dates):
                    name=None
                    while not name or name in used:
                        name=self.rng.choice(FIRST)+' '+self.rng.choice(LAST)
                    used.add(name)
                    emp={'id':f'E-{len(self.people)+1:03}','name':name,'role':role,'type':typ,'rate':rate,'hire':str(d),'separation':str(dates[i+1]) if i+1<len(dates) else None,'position_id':f'P-{len(self.slots)+1:03}', 'separation_reason':self.rng.choice(['Resigned','Relocated','Returned to school','Career change']) if i+1<len(dates) else None,'tip_weight':tip,'workdays':workdays,'shift_start':f'{shift_start:02}:00','shift_end':f'{shift_start+8:02}:00','shifts':[],'payments':[]}
                    self.people.append(emp);slot.append(emp)
                self.slots.append(slot)
    def active(self,d):
        k=str(d)
        return [e for e in self.people if e['hire']<=k and (e['separation'] is None or k<e['separation'])]
    def day(self,d,guests,tips,receipts):
        week=d-dt.timedelta(days=d.weekday())
        if week!=self.week:self.week=week;self.weekly.clear()
        active=self.active(d); staff=defaultdict(list)
        for e in active:staff[e['role']].append(e)
        rows=[]
        for role in ('General manager','Head chef'):
            e=staff[role][0]; days=366 if calendar.isleap(d.year) else 365
            i=(d-dt.date(d.year,1,1)).days
            gross=round(e['rate']*(i+1)/days)-round(e['rate']*i/days)
            # Salary accrues daily; recorded work hours are informational.
            working=d.weekday() in e['workdays']
            rows.append((e,{'date':str(d),'clock_in':str(d)+'T09:00:00' if working else None,'clock_out':str(d)+'T17:00:00' if working else None,'hours':8 if working else 0,'regular_hours':8 if working else 0,'overtime_hours':0,'rate':e['rate'],'gross':gross,'tips':0}))
        for e in active:
            if e['type']!='hourly' or d.weekday() not in e['workdays']:continue
            hour=8; start_hour=int(e['shift_start'][:2])
            regular=min(hour,max(0,40-self.weekly[e['id']])); ot=hour-regular
            self.weekly[e['id']]+=hour; gross=regular*e['rate']+round(ot*e['rate']*1.5)
            rows.append((e,{'date':str(d),'clock_in':f'{d}T{start_hour:02}:00:00','clock_out':f'{d}T{start_hour+hour:02}:00:00','hours':hour,'regular_hours':regular,'overtime_hours':ot,'rate':e['rate'],'gross':gross,'tips':0}))
        shares=defaultdict(int); direct=defaultdict(int); crew=defaultdict(int)
        servers=[(e,r) for e,r in rows if e['role']=='Server']
        # Each receipt has a primary server. The remaining 50% is distributed
        # among other on-duty non-management crew, proportionate to hours.
        for i,receipt in enumerate(receipts):
            eligible=[e for e,r in servers if r['clock_in']<=receipt['ordered_at'] and r['clock_out']>=receipt['paid_at']]
            if not eligible:raise AssertionError(f'No server covers {receipt["id"]}')
            primary=eligible[i%len(eligible)]
            receipt['server_id']=primary['id']; receipt['server_name']=primary['name']
            own=receipt['tip']//2; pooled=receipt['tip']-own
            receipt['server_tip']=own; receipt['crew_tip']=pooled
            direct[primary['id']]+=own
            for eid,amount in divide(pooled,[(e['id'],r['hours']) for e,r in rows if e['id']!=primary['id'] and e['role'] not in ('General manager','Shift supervisor') and r['hours']>0]).items():
                crew[eid]+=amount
        for e,r in rows:shares[e['id']]=direct[e['id']]+crew[e['id']]
        wages=sum(r['gross'] for e,r in rows); burden=round(wages*.12)
        burdens=divide(burden,[(e['id'],r['gross']) for e,r in rows])
        for e,r in rows:
            r['tips']=shares.get(e['id'],0); r['direct_tips']=direct[e['id']]; r['crew_tips']=crew[e['id']]; r['employer_burden']=burdens[e['id']]
            e['shifts'].append(r);self.pending[e['id']].append(r)
        assert sum(r['tips'] for e,r in rows)==tips
        return wages,burden
    def pay(self,d,invoice):
        for e in self.people:
            rows=self.pending.pop(e['id'],[])
            if not rows:continue
            e['payments'].append({'date':str(d),'period_start':rows[0]['date'],'period_end':rows[-1]['date'],'invoice':invoice,**{k:sum(r[k] for r in rows) for k in ('hours','regular_hours','overtime_hours','gross','tips','direct_tips','crew_tips','employer_burden')}})
    def save(self,out):
        path=out/'employees';path.mkdir(parents=True,exist_ok=True)
        def write(p,obj):p.write_text(json.dumps(obj,separators=(',',':')),encoding='utf-8')
        index=[]
        for e in self.people:
            index.append({k:v for k,v in e.items() if k not in ('shifts','payments')})
            write(path/(e['id']+'.json'),e)
        write(out/'employees.json',index)
        return len(index)
