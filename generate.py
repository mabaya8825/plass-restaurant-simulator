"""Deterministic fictional restaurant database; Python 3.10+, standard library only."""
import calendar, csv, datetime as dt, json, random, argparse, math
from collections import defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parent
START=dt.date(2022,1,1); END=dt.date(2028,12,31)
SEED=8212022
# Target 2026 menu prices and ingredient costs in dollars. Backcast to opening-year cents.
MENU_2026=[
("Prime ribeye steak","Entrée",48,17,8),("Filet mignon","Entrée",56,21,5),("New York strip steak","Entrée",44,15,6),("Braised short ribs","Entrée",38,12,7),("Herb-roasted chicken","Entrée",29,8,13),("Pan-seared salmon","Entrée",36,11,11),("Chilean sea bass","Entrée",45,16,4),("Lobster tail","Entrée",58,23,3),("Seared scallops","Entrée",42,14,5),("Seafood linguine","Entrée",34,10,8),("Truffle mushroom risotto","Entrée",28,7,7),("Chicken Alfredo","Entrée",27,7,10),("Wild mushroom ravioli","Entrée",29,8,7),("Signature Wagyu burger","Entrée",25,8,12),("Grilled chicken Caesar salad","Entrée",22,6,9),
("Jumbo lump crab cakes","Appetizer",22,8,12),("Garlic butter shrimp","Appetizer",18,6,19),("Burrata and heirloom tomatoes","Appetizer",16,5,16),("Crispy calamari","Appetizer",17,5,21),("French onion soup","Appetizer",12,3,18),("Charcuterie board","Appetizer",28,10,14),
("Truffle parmesan fries","Side",10,2.6,24),("Garlic mashed potatoes","Side",9,2.3,19),("Grilled asparagus","Side",12,3.7,15),("Lobster mac and cheese","Side",18,6,10),("Roasted Brussels sprouts","Side",10,2.7,16),("Sautéed wild mushrooms","Side",12,3.5,16),
("Vanilla crème brûlée","Dessert",13,3.5,25),("New York cheesecake","Dessert",12,3.1,24),("Chocolate lava cake","Dessert",14,4,25),("Tiramisu","Dessert",13,3.5,16),("Artisan gelato","Dessert",9,2.5,10),
("Soft drink","Nonalcoholic",4,.6,25),("Sparkling water","Nonalcoholic",7,1.7,18),("Artisan lemonade","Nonalcoholic",7,1.3,23),("Cappuccino","Nonalcoholic",6,1.25,15),("Espresso","Nonalcoholic",5,.9,9),("Signature mocktail","Nonalcoholic",12,2.8,10),
("Domestic beer","Alcoholic",7,1.9,12),("Craft beer","Alcoholic",10,3,19),("House wine by glass","Alcoholic",13,3.8,23),("Premium wine by glass","Alcoholic",22,6.8,12),("Classic cocktail","Alcoholic",16,4,16),("Signature cocktail","Alcoholic",19,5.2,15),("Bottle of wine","Alcoholic",68,24,3)]
MENU=[(n,g,round(p*100/1.025**4),round(c*100/1.035**4),w) for n,g,p,c,w in MENU_2026]
# Name, location, quantity, unit purchase price dollars, useful life years
ASSETS=[
("Commercial range","Kitchen",2,5200,10),("Convection oven","Kitchen",2,6200,10),("Flat-top griddle","Kitchen",1,3600,8),("Deep fryer","Kitchen",2,1800,7),("Charbroiler","Kitchen",1,3500,8),("Walk-in refrigerator","Kitchen",1,15500,12),("Walk-in freezer","Kitchen",1,14500,12),("Reach-in refrigerator","Kitchen",2,3200,8),("Prep refrigerator","Kitchen",2,2800,7),("Ice machine","Bar",1,4300,6),("Commercial dishwasher","Kitchen",1,7400,8),("Exhaust hood and suppression","Kitchen",1,12500,15),("Microwave","Kitchen",2,650,4),("Food processor","Kitchen",2,580,4),("Stand mixer","Kitchen",1,1400,6),("Blender","Bar",3,390,3),("Coffee brewer","Bar",2,650,5),("Espresso machine","Bar",1,3100,7),("Draft beer system","Bar",1,4000,8),("Bottle cooler","Bar",2,1900,7),("Wine refrigerator","Bar",1,1600,6),("Water filtration system","Kitchen",1,1200,5),("Stainless prep table","Kitchen",5,550,12),("Shelving unit","Storage",8,320,10),("Three-compartment sink","Kitchen",1,1600,15),("Handwash sink","Kitchen",3,450,12),("Pots and pans set","Kitchen",6,300,4),("Knife set","Kitchen",4,210,3),("Utensil set","Kitchen",6,220,3),("Plate set (12)","Dining",15,105,3),("Glassware set (12)","Bar",15,85,2),("Flatware set (12)","Dining",15,70,3),("Dining chairs","Dining",64,145,6),("Booth seats","Dining",16,420,9),("Indoor tables","Dining",20,350,8),("Patio chairs","Patio",24,115,4),("Patio tables","Patio",6,320,5),("Patio umbrellas","Patio",6,230,3),("Host stand","Dining",1,750,8),("Service station","Dining",3,650,8),("POS terminal","Front",3,1000,4),("Receipt printer","Front",3,240,4),("Payment terminal","Front",4,300,4),("Router and network","Office",1,580,4),("Office computer","Office",1,1150,5),("Security camera system","Building",1,2100,6),("HVAC system","Building",1,18000,15),("Water heater","Building",1,2600,10),("Flooring and fit-out","Building",1,38000,15),("Lighting fixtures","Building",25,140,10),("Signage","Building",1,4500,10),("Vacuum and floor cleaner","Building",2,550,4),("Fire extinguishers","Building",5,125,5),("Waste containers","Building",8,95,4),("High chairs","Dining",4,120,5)]
TIPS=[(0,0,9),(5,5,5),(10,10,12),(15,15,23),(20,20,36),(25,25,10),(30,49,4),(50,99,.95),(100,199,.045),(200,499,.004),(500,999,.0009),(1000,5000,.0001)]
HOLIDAY_TIPS=[(0,0,4),(5,5,2),(10,10,5),(15,15,13),(20,20,37),(25,25,25),(30,49,11),(50,99,2.75),(100,199,.225),(200,499,.02),(500,999,.0045),(1000,5000,.0005)]
def holiday(d):
    fixed={(1,1):"New Year's Day",(2,14):"Valentine's Day",(7,4):"Independence Day",(12,24):"Christmas Eve",(12,25):"Christmas Day",(12,31):"New Year's Eve"}
    if (d.month,d.day) in fixed:return fixed[(d.month,d.day)]
    if d.month==5 and d.weekday()==6 and 8<=d.day<=14:return "Mother's Day"
    if d.month==6 and d.weekday()==6 and 15<=d.day<=21:return "Father's Day"
    if d.month==11 and d.weekday()==3 and 22<=d.day<=28:return "Thanksgiving"
    if d.month==9 and d.weekday()==0 and d.day<=7:return "Labor Day"
    if d.month==5 and d.weekday()==0 and d.day+7>calendar.monthrange(d.year,d.month)[1]:return "Memorial Day"
    return None
SEASON=[.65,.75,.85,.95,1.10,1.30,1.45,1.35,1.10,.95,.85,1.05]
VENDORS=["Willow Food Supply","North Valley Restaurant Equipment","Pacific Beverage Wholesale","Evergreen Facility Services"]
ACCOUNTS=['Cash','Inventory','Equipment','Accumulated depreciation','Loan payable','Sales tax payable','Tips payable','Payroll payable','Income tax payable','Owner equity','Food sales','Beverage sales','Refunds','Food cost','Spoilage','Wages','Payroll burden','Rent','Utilities','Insurance','Marketing','Maintenance','Permits','Payment fees','Depreciation','Interest','Disposal loss','Income tax expense']
def dump(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True); path.write_text(json.dumps(obj,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
def dateadd(d,years):
    return d.replace(year=d.year+years,day=min(d.day,calendar.monthrange(d.year+years,d.month)[1]))
def main():
    ap=argparse.ArgumentParser(); ap.add_argument('--output',type=Path,default=ROOT/'data'); ap.add_argument('--seed',type=int,default=SEED); args=ap.parse_args()
    from payroll import Payroll
    payroll=Payroll(START,END,args.seed)
    out=args.output; rng=random.Random(args.seed); bal=defaultdict(int); assets=[]; loans=[]; days=[]; monthly=[]; receipts=[]; bills=[]; journals=[]; monthly_key=''; counter=0; invoice=0; total_receipts=0; total_orders=0; yr_base={}
    def post(date,desc,*lines):
        assert sum(v for _,v in lines)==0,(date,desc,lines)
        for a,v in lines: bal[a]+=v
        journals.append({'date':str(date),'description':desc,'lines':[[a,v] for a,v in lines]})
    def bill(d,kind,desc,amount,vendor,asset_id=None):
        nonlocal invoice
        invoice+=1; b={'id':f'INV-{invoice:06}','date':str(d),'category':kind,'description':desc,'vendor':vendor,'amount':amount,'asset_id':asset_id}; bills.append(b); return b['id']
    def buy(d,name,loc,qty,unit,life,slot,prior=None):
        cost=qty*unit; aid=f'A-{len(assets)+1:04}'; planned=dateadd(d,life)
        a={'id':aid,'slot':slot,'name':name,'location':loc,'quantity':qty,'unit_cost':unit,'cost':cost,'life_years':life,'acquired':str(d),'planned_replacement':str(planned),'disposed':None,'replacement_for':prior,'depreciation':0,'invoice':bill(d,'Capital purchase',f'{qty} × {name}',cost,VENDORS[1],aid)}
        assets.append(a); post(d,f'Purchase {aid}',('Equipment',cost),('Cash',-cost)); return a
    def borrow(d,amount,rate,months):
        n=len(loans)+1; r=rate/12; payment=round(amount*r/(1-(1+r)**-months)); l={'id':f'L-{n:03}','start':str(d),'principal':amount,'rate':rate,'term_months':months,'monthly_payment':payment,'balance':amount,'payments':[]}; loans.append(l); post(d,f'Loan draw {l["id"]}',('Cash',amount),('Loan payable',-amount))
    def flush(key):
        if not key:return
        dump(out/'months'/f'{key}.json',{'receipts':receipts,'bills':bills,'journal':journals})
        monthly.append({'month':key,'receipts':len(receipts),'bills':len(bills)})
        receipts.clear();bills.clear();journals.clear()
    def costpay(d,acct,desc,amount,vendor):
        post(d,desc,(acct,amount),('Cash',-amount)); bill(d,acct,desc,amount,vendor)
    def snapshot():
        return {a:bal[a] for a in ACCOUNTS}
    d=START; groups={g:[m for m in MENU if m[1]==g] for g in set(m[1] for m in MENU)}
    while d<=END:
        key=str(d)[:7]
        if key!=monthly_key: flush(monthly_key); monthly_key=key
        before=snapshot(); events=[]
        if d==START:
            post(d,'Owner opening contribution',('Cash',22500000),('Owner equity',-22500000)); borrow(d,16000000,.0825,84); borrow(d,8000000,.095,60)
            for i,(n,loc,q,u,life) in enumerate(ASSETS): buy(d,n,loc,q,round(u*100*(1.35 if loc in ('Dining','Patio','Bar') else 1.12)),life,i+1)
            post(d,'Initial stock purchase',('Inventory',650000),('Cash',-650000)); bill(d,'Inventory','Opening stock',650000,VENDORS[0])
        for a in list(assets):
            if a['disposed'] is None and d==dt.date.fromisoformat(a['planned_replacement']):
                remaining=a['cost']-a['depreciation']; post(d,f'Retire {a["id"]}',('Accumulated depreciation',a['depreciation']),('Disposal loss',remaining),('Equipment',-a['cost']))
                a['disposed']=str(d); new=buy(d,a['name'],a['location'],a['quantity'],round(a['unit_cost']*1.03**a['life_years']),a['life_years'],a['slot'],a['id']); events.append(f'Replaced {a["name"]}: {a["id"]} → {new["id"]}')
        if d.day==1:
            for acct,amt,desc in [('Rent',1250000,'Monthly lease'),('Insurance',165000,'Property and liability coverage'),('Marketing',105000,'Monthly local advertising')]: costpay(d,acct,desc,round(amt*1.025**(d.year-2022)),VENDORS[3])
            if d.month==1: costpay(d,'Permits','Annual permits and license renewals',190000,VENDORS[3])
            for l in loans:
                if l['start']<str(d) and l['balance']>0:
                    interest=round(l['balance']*l['rate']/12); principal=min(l['balance'],l['monthly_payment']-interest); l['balance']-=principal
                    post(d,f'Loan payment {l["id"]}',('Interest',interest),('Loan payable',principal),('Cash',-principal-interest)); l['payments'].append({'date':str(d),'principal':principal,'interest':interest,'balance':l['balance'],'invoice':bill(d,'Loan payment',l['id'],principal+interest,'Fictional community bank')})
            if bal['Sales tax payable']<0:
                tax=-bal['Sales tax payable']; post(d,'Prior sales tax remittance',('Sales tax payable',tax),('Cash',-tax)); bill(d,'Tax remittance','Prior sales tax',tax,'Simulated tax authority')
            if d.month==4 and bal['Income tax payable']<0:
                tax=-bal['Income tax payable']; post(d,'Annual estimated income tax settlement',('Income tax payable',tax),('Cash',-tax)); bill(d,'Tax remittance','Income tax settlement',tax,'Simulated tax authority')
        if d.day==15: costpay(d,'Utilities','Electricity, gas, water, internet',round(rng.uniform(260000,390000)*SEASON[d.month-1]),VENDORS[3])
        if rng.random()<.035:
            costpay(d,'Maintenance','Unplanned equipment or building repair',rng.randint(12000,220000),VENDORS[3]); events.append('Unplanned repair')
        age=(d-START).days; ramp=min(1,.48+.52*age/500); demand=SEASON[d.month-1]*[.79,.83,.94,1.03,1.25,1.40,1.14][d.weekday()]*ramp
        shock=rng.lognormvariate(-.018,.19)
        if rng.random()<.022: shock*=rng.choice([.48,1.55]); events.append('Unusual local demand')
        occasion=holiday(d)
        if occasion: shock*=1.28; events.append('Holiday demand: '+occasion)
        guests_target=min(265 if 5<=d.month<=9 else 205,max(22,round(132*demand*shock)))
        # Receipt parties consume capacity; timestamps reflect meal demand.
        guests=0; sales=taxes=tips=cogs=ref=fees=food=bev=0; channels=defaultdict(int); today=[]
        while guests<guests_target:
            size=min(guests_target-guests,rng.choices([1,2,3,4,5,6,7,8],[12,40,18,19,5,3,2,1])[0]); guests+=size
            channel=rng.choices(['Dine-in','Takeout'],[86,14])[0]
            lunch=rng.random()<.38
            ordered_min=rng.randint(11*60,14*60+59) if lunch else rng.randint(15*60,22*60+35 if channel=='Takeout' else 21*60+30)
            close_min=min(23*60,ordered_min+(rng.randint(8,22) if channel=='Takeout' else rng.randint(45,90) if lunch else rng.randint(60,90)))
            def stamp(mm):return f'{d}T{mm//60:02}:{mm%60:02}:00'
            items=defaultdict(int)
            def choose(g): 
                ms=groups[g]; weights=[x[4]*((1.35 if x[2]<3000 else .65) if lunch and g=='Entrée' else 1) for x in ms]; m=rng.choices(ms,weights)[0]; items[MENU.index(m)]+=1
            if rng.random()<(.32 if lunch else .66):choose('Appetizer')
            for _ in range(size):
                choose('Entrée')
                if rng.random()<(.30 if lunch else .48):choose('Side')
                if rng.random()<(.18 if lunch else .35):choose('Dessert')
                if rng.random()<.88:choose('Alcoholic' if channel=='Dine-in' and rng.random()<(.16 if lunch else .46) else 'Nonalcoholic')
                if channel=='Dine-in' and rng.random()<(.08 if lunch else .23):choose('Alcoholic')
            lines=[]; subtotal=rcost=rf=rb=0
            for i,q in items.items():
                m=MENU[i]; price=round(m[2]*1.025**(d.year-2022)/5)*5; ct=round(m[3]*1.035**(d.year-2022)); v=q*price; subtotal+=v; rcost+=ct*q
                if m[1] in ['Alcoholic','Nonalcoholic']:rb+=v
                else:rf+=v
                lines.append({'name':m[0],'category':m[1],'quantity':q,'unit_price':price,'total':v,'cost':ct*q})
            discount=round(subtotal*.15) if rng.random()<.025 else 0
            refund=round((subtotal-discount)*.20) if rng.random()<.004 else 0
            net=subtotal-discount-refund; tx=round(net*.08); tip_table=HOLIDAY_TIPS if occasion else TIPS; lo,hi,_=rng.choices(tip_table,[x[2] for x in tip_table])[0]; pct=rng.randint(lo,hi) if channel=='Dine-in' else rng.choices([0,5,10,15,20,25],[55,10,12,12,9,2] if occasion else [70,10,10,7,3,0])[0]; tip=round(net*pct/100); total=net+tx+tip
            pay=rng.choices(['Credit card','Debit card','Cash'],[65,24,11])[0]; fee=round(total*.027)+25 if pay!='Cash' else 0
            # Gross sales and deductions separately recorded.
            counter+=1; rec={'id':f'R-{d:%Y%m%d}-{counter:07}','ordered_at':stamp(ordered_min),'paid_at':stamp(close_min),'channel':channel,'holiday':occasion,'meal_period':'Lunch' if lunch else 'Dinner','guests':size,'table':None if channel=='Takeout' else rng.randint(1,26 if 5<=d.month<=9 else 20),'items':lines,'subtotal':subtotal,'discount':discount,'refund':refund,'net_sales':net,'tax':tx,'tip_percent':pct,'tip':tip,'total':total,'payment':pay,'fee':fee,'cost':rcost}
            today.append(rec); food+=rf;bev+=rb;ref+=discount+refund; sales+=net;taxes+=tx;tips+=tip;cogs+=rcost;fees+=fee;channels[channel]+=1
        today.sort(key=lambda x:x['paid_at']); receipts.extend(today); total_receipts+=len(today);total_orders+=guests
        post(d,'Daily customer receipts',('Cash',sales+taxes+tips),('Food sales',-food),('Beverage sales',-bev),('Refunds',ref),('Sales tax payable',-taxes),('Tips payable',-tips))
        if tips: post(d,'Gratuities paid to staff',('Tips payable',tips),('Cash',-tips))
        post(d,'Card processing fees',('Payment fees',fees),('Cash',-fees))
        waste=round(cogs*rng.uniform(.025,.055))
        # Replenishment keeps approximately three days of stock on hand.
        need=max(0,cogs+waste+max(300000,round(cogs*2.5))-bal['Inventory'])
        if need:
            post(d,'Supplier delivery',('Inventory',need),('Cash',-need)); bill(d,'Inventory','Food and beverage stock delivery',need,VENDORS[0])
        post(d,'Ingredient consumption',('Food cost',cogs),('Spoilage',waste),('Inventory',-cogs-waste))
        wages,burden=payroll.day(d,guests,tips,today)
        post(d,'Staff payroll accrued',('Wages',wages),('Payroll burden',burden),('Payroll payable',-wages-burden))
        if age%14==13 or d==END:
            owed=-bal['Payroll payable']; post(d,'Biweekly payroll settlement',('Payroll payable',owed),('Cash',-owed)); invoice_id=bill(d,'Payroll','Staff wages and employer burden',owed,'Restaurant payroll'); payroll.pay(d,invoice_id)
        dep=0
        for a in assets:
            if a['disposed'] is None:
                s=dt.date.fromisoformat(a['acquired']); e=dt.date.fromisoformat(a['planned_replacement']); target=min(a['cost'],round(a['cost']*((d-s).days+1)/(e-s).days)); delta=target-a['depreciation']; a['depreciation']=target; dep+=delta
        if dep: post(d,'Daily straight-line depreciation',('Depreciation',dep),('Accumulated depreciation',-dep))
        if bal['Cash']<1500000 and not any(l['start']==str(d) for l in loans):
            borrow(d,5000000,.095,48); events.append('Working-capital loan drawn')
        if d.month==1 and d.day==1: yr_base=before
        expenses=[a for a in ACCOUNTS if ACCOUNTS.index(a)>=13 and a not in ['Income tax expense']]
        profit=-sum(bal[a]-yr_base.get(a,0) for a in ['Food sales','Beverage sales','Refunds']+expenses)
        if d.month==12 and d.day==31 and profit>0:
            est=round(profit*.22); post(d,'Illustrative annual income tax provision',('Income tax expense',est),('Income tax payable',-est)); events.append('Annual tax provision recorded')
        assert sum(bal.values())==0
        after=snapshot()
        days.append({'date':str(d),'guests':guests,'receipts':len(today),'sales':sales,'tax':taxes,'tips':tips,'cogs':cogs,'events':events,'holiday':occasion,'balances':after,'movement':{a:after[a]-before[a] for a in ACCOUNTS},'channels':dict(channels)})
        d+=dt.timedelta(days=1)
    flush(monthly_key)
    employee_count=payroll.save(out)
    dump(out/'daily.json',days); dump(out/'assets.json',assets); dump(out/'loans.json',loans); dump(out/'menu.json',[{'name':n,'category':g,'price':p,'cost':c,'weight':w} for n,g,p,c,w in MENU]); dump(out/'manifest.json',{'seed':args.seed,'start':str(START),'end':str(END),'months':monthly,'employee_count':employee_count,'receipt_count':total_receipts,'guest_count':total_orders,'opening_hour':'11:00','closing_hour':'23:00','tip_probabilities':TIPS,'holiday_tip_probabilities':HOLIDAY_TIPS,'sales_tax':.08,'income_tax_assumption':.22,'accounts':ACCOUNTS})
    from menu_analytics import build
    build(out)
    print(f'{len(days):,} days; {total_receipts:,} receipts; {total_orders:,} guests; {len(assets)} asset records; {len(loans)} loans. All journal postings balanced.')
    for y in range(2022,2029):
        ds=[i for i in days if i['date'].startswith(str(y))]; m={a:sum(x['movement'][a] for x in ds) for a in ACCOUNTS}; print(y,'sales',sum(x['sales'] for x in ds)//100,'profit',-sum(m[a] for a in ACCOUNTS[10:])//100,'cash',ds[-1]['balances']['Cash']//100)
if __name__=='__main__':main()
