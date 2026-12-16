"""Compact item-level daily sales rollups calculated from generated paid receipts."""
import json
from pathlib import Path
from collections import defaultdict

def build(out):
    out=Path(out)
    menu=json.loads((out/'menu.json').read_text(encoding='utf-8'))
    names=[m['name'] for m in menu]
    ids={n:i for i,n in enumerate(names)}
    # Each row is [item_id, units, number_of_receipts, gross item revenue cents, ingredient cost cents].
    for year in range(2022,2029):
        totals=defaultdict(lambda:defaultdict(lambda:[0,0,0,0]))
        for path in sorted((out/'months').glob(f'{year}-*.json')):
            records=json.loads(path.read_text(encoding='utf-8'))['receipts']
            for r in records:
                d=r['paid_at'][:10]
                # Receipt items are already consolidated by item, but dedupe defensively.
                seen=set()
                for line in r['items']:
                    i=ids[line['name']]
                    acc=totals[d][i]
                    acc[0]+=line['quantity']
                    if i not in seen:acc[1]+=1;seen.add(i)
                    acc[2]+=line['total'];acc[3]+=line['cost']
        result={'items':names,'days':[{ 'date':d,'items':[[i,*v] for i,v in sorted(items.items())]} for d,items in sorted(totals.items())]}
        (out/'menu_sales').mkdir(exist_ok=True)
        (out/'menu_sales'/f'{year}.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print('Menu analytics: seven annual rollup files created from paid receipts.')

if __name__=='__main__':build(Path(__file__).resolve().parent/'data')
