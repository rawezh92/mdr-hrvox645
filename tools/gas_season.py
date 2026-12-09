"""Gas use by month of the year, fitted from Zenner refills (Rawezh asked 9 Dec 2026: average use, winter boilers, Friday run-outs).
Usage: python3 tools/gas_season.py [zenner folder]. Writes gas-season.json next to recharges-by-apartment.json."""
import json,collections,datetime as D,statistics as S,sys
ZD=sys.argv[1] if len(sys.argv)>1 else '/mnt/project-files/website/zenner'
R=json.load(open(ZD+'/recharges-by-apartment.json'))
d=lambda s:D.date.fromisoformat(s)
def evs(v):
    c=collections.defaultdict(float)
    for r in v:
        if r['m3']>0: c[r['d']]+=r['m3']
    return sorted(c.items())
ints=[]  # (apt, start, end, q)
for a,v in R.items():
    e=evs(v)
    for (d1,q),(d2,_) in zip(e,e[1:]):
        n=(d(d2)-d(d1)).days
        if 3<=n<=200: ints.append((a,d(d1),d(d2),q))
def expo(s,e,idx):
    x=0;t=s
    while t<e: x+=idx[t.month-1]; t+=D.timedelta(1)
    return x
idx=[1.0]*12
for it in range(30):
    base=collections.defaultdict(lambda:[0,0])
    for a,s,e,q in ints: b=base[a]; b[0]+=q; b[1]+=expo(s,e,idx)
    B={a:b[0]/b[1] for a,b in base.items()}
    num=[0]*12;den=[0]*12
    for a,s,e,q in ints:
        ex=expo(s,e,idx); t=s
        while t<e:
            w=idx[t.month-1]/ex  # share of q in this day
            num[t.month-1]+=q*w; den[t.month-1]+=B[a]; t+=D.timedelta(1)
    new=[num[i]/den[i] if den[i] else None for i in range(12)]
    # fill/smooth
    f=[x if x is not None else 1 for x in new]
    sm=[(f[i-1]+2*f[i]+f[(i+1)%12])/4 for i in range(12)]
    m=sum(sm)/12; idx=[x/m for x in sm]
cnt=[0]*12
for a,s,e,q in ints:
    t=s
    while t<e: cnt[t.month-1]+=1; t+=D.timedelta(1)
print('idx',[round(x,2) for x in idx]); print('apt-days',cnt)
# backtest: predict last interval end from earlier intervals
err=collections.defaultdict(list)
for a,v in R.items():
    e=evs(v)
    for k in range(2,len(e)):
        prev=e[:k]; ii=[(d(x[0]),d(y[0]),x[1]) for x,y in zip(prev,prev[1:]) if 3<=(d(y[0])-d(x[0])).days<=200][-4:]
        if not ii: continue
        b=sum(q for s,t,q in ii)/sum(expo(s,t,idx) for s,t,q in ii)
        rem=prev[-1][1]; t=d(prev[-1][0])
        while rem>0 and (t-d(prev[-1][0])).days<400: rem-=b*idx[t.month-1]; t+=D.timedelta(1)
        actual=d(e[k][0]); n=len(ii)
        err[min(n,3)].append((actual-t).days)
for n in sorted(err):
    x=sorted(err[n]); ab=sorted(abs(y) for y in x)
    print(n,len(x),'median',S.median(x),'abs50',ab[len(ab)//2],'abs75',ab[int(len(ab)*.75)])
acc={n:sorted(abs(y) for y in err[n])[len(err[n])//2] for n in err}
json.dump(dict(idx=[round(x,3) for x in idx], accDays={str(k):v for k,v in acc.items()}, tested={str(k):len(v) for k,v in err.items()},
  source='Zenner Recharge searching export (Jan-9 Dec 2026), all apartments linked to a Zenner card; fitted by tools/gas_season.py',
  note='m3 bought at one refill is assumed used up by the next refill; month factors are relative use (1 = yearly average)'),
  open(ZD+'/gas-season.json','w'),indent=1)
