import json,sys
import os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','docs','pruebas','')
C=json.load(open(D+'respuestas-correos.json')); L=json.load(open(D+'respuestas-llamadas.json'))
# mapa: id -> [(herramienta, escenario 'P' prudente | 'A' ambicioso, prob de pasar a resuelve)]
P,A='P','A'
MC={
'C01':[('T3',A,.8)],
'C02':[('T1',P,.7),('T5',A,.85)],'C04':[('T1',P,.7),('T5',A,.75)],'C14':[('T1',P,.7),('T5',A,.75)],'C24':[('T1',P,.7),('T5',A,.75)],
'C03':[('T3',P,.4)],'C07':[('T1',P,.6),('T6',A,.8)],'C09':[('T1',P,.5),('T4',A,.7)],'C10':[('T3',P,.6)],
'C11':[('T1',P,.7),('T5',A,.75)],'C12':[('T3',P,.6)],'C13':[('T1',P,.6),('T5',A,.8)],'C17':[('T3',P,.4)],
'C18':[('T3',P,.5),('T1',P,.6)],'C19':[('T1',P,.7),('T5',A,.8)],'C22':[('T1',P,.5),('T6',A,.7)],
'C28':[('T1',P,.5),('T5',A,.8)],'C29':[('T1',P,.5),('T5',A,.7)],'C31':[('T3',P,.5)],'C34':[('T1',P,.6)],
'C35':[('T1',P,.6),('T5',A,.7)],'C37':[('T1',P,.6),('T6',A,.7)],'C39':[('T3',P,.5)],'C41':[('T1',P,.6),('T6',A,.8)],
'C44':[('T1',P,.7),('T5',A,.8)],'C46':[('T1',P,.5)],'C48':[('T1',P,.6)],'C50':[('T3',P,.7)],'C52':[('T1',P,.7),('T6',A,.8)],
'C56':[('T1',P,.5)],'C57':[('T1',P,.5)],'C58':[('T1',P,.5)],'C61':[('T1',P,.5)],
}
ML={
'L01':[('T4',A,.7)],'L02':[('T4',A,.5)],'L03':[('T4',A,.2)],'L04':[('T4',A,.3)],'L05':[('T4',A,.6)],'L06':[('T4',A,.6)],'L07':[('T4',A,.2)],
'L10':[('T4',A,.5)],'L11':[('T4',A,.3)],'L12':[('T4',A,.3)],'L13':[('T3',P,.6)],'L25':[('T4',A,.6)],'L26':[('T4',A,.2)],'L27':[('T4',A,.2)],'L42':[('T4',A,.2)],
'L09':[('T3',P,.3),('T1',P,.5),('T5',A,.7)],'L15':[('T3',P,.1)],'L16':[('T1',P,.5),('T4',A,.7)],'L22':[('T7',P,.3)],'L34':[('T3',P,.3)],
'L38':[('T3',P,.5)],'L39':[('T3',P,.5)],'L41':[('T1',P,.5),('T5',A,.8)],'L45':[('T1',P,.6)],'L46':[('T1',P,.6)],'L48':[('T1',P,.7)],
'L49':[('T3',P,.4),('T1',P,.6)],'L50':[('T3',P,.5),('T1',P,.7),('T5',A,.8)],'L53':[('T1',P,.4),('T6',A,.7)],'L55':[('T1',P,.5),('T6',A,.7)],
'L58':[('T1',P,.4)],'L59':[('T1',P,.4),('T5',A,.6)],'L65':[('T1',P,.6)],'L66':[('T3',P,.5)],
}
ORD=['T3','T1','T7','T2','T5','T6','T4']
def run(items,M,freq,cls,tot):
    base=sum(freq(x) for x in items if cls(x)=='resuelve')
    out={}
    for esc in ('P','A'):
        enabled=set(); prev=base; rows=[]
        for t in ORD:
            enabled.add(t); r=base
            for x in items:
                if cls(x)=='resuelve': continue
                ps=[p for (tt,e,p) in M.get(x['id'],[]) if tt in enabled and (e=='P' or esc=='A')]
                if ps: r+=freq(x)*max(ps)
            rows.append((t,r-prev,r)); prev=r
        out[esc]=rows
    return base,out
for name,items,M,freq,cls,tot in [('CORREO',C,MC,lambda x:x['frecuencia'],lambda x:x['clasificacion'],303),
                                   ('LLAMADA',L,ML,lambda x:x['casos'],lambda x:x['clasificacion'],2635)]:
    base,out=run(items,M,freq,cls,tot)
    print(name,'base',round(base),f'{base/tot:.1%}')
    for esc,rows in out.items():
        print(' ',esc, ' | '.join(f"{t}:+{d:.0f}({d/tot:.1%})→{r/tot:.1%}" for t,d,r in rows))
# llamadas con total 2971
