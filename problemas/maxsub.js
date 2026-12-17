// Subarreglo máximo (dividir y conquistar)
// · Divide: cortar por la mitad con la tijera.
// · Caso base: un solo número (el mejor subarreglo es ese número).
// · Combina: calcular a mano el mejor que cruza el corte y quedarse con el mayor entre izquierda, cruce y derecha.
{
const {list,esc}=RV,S=()=>RV.st;
const vals=a=>a.map(x=>x.v);
function brute(a){let b={lo:0,hi:0,sum:a[0]};for(let i=0;i<a.length;i++){let s=0;for(let j=i;j<a.length;j++){s+=a[j];if(s>b.sum)b={lo:i,hi:j,sum:s}}}return b}
const sumR=(a,lo,hi)=>a.slice(lo,hi+1).reduce((s,x)=>s+x,0);
function mk(items){const n=RV.mk({items,state:'raw'});if(items.length===1){n.state='done';n.base=true;n.best={lo:0,hi:0,sum:items[0].v}}return n}
const sub=(a,b)=>list(a.slice(b.lo,b.hi+1));
function crossBest(a,mid){let l=mid-1,ls=-Infinity,s=0;for(let i=mid-1;i>=0;i--){s+=a[i];if(s>ls){ls=s;l=i}}
  let r=mid,rs=-Infinity;s=0;for(let j=mid;j<a.length;j++){s+=a[j];if(s>rs){rs=s;r=j}}return{lo:l,hi:r,sum:ls+rs,ls,rs}}

function resRow(n,live,attr){const b=n.best;
  return RV.row(n.items,{live,c:k=>k>=b.lo&&k<=b.hi?'ok':'g2',attr})+`<div class="sum">suma máxima = <b>${esc(b.sum)}</b></div>`}

function pickCross(n,k){const a=n.svals,m=n.mid,x=n.x,cb=crossBest(a,m);
  if(k<m){if(x.l!=null)return RV.err('Ya elegiste dónde empieza el cruce. Ahora toca un número a la derecha del corte.');
    const s=sumR(a,k,m-1);if(s<cb.ls)return RV.err(`Desde ${esc(a[k])} hasta el corte se suma ${s}, pero empezando en otra posición se llega a ${cb.ls}. Busca la suma acumulada más grande a la izquierda.`);
    x.l=k;RV.msg(`✓ La mejor parte izquierda del cruce es ${list(a.slice(k,m))}, con suma ${s}.`+(x.r==null?' Ahora elige dónde termina a la derecha.':''))}
  else{if(x.r!=null)return RV.err('Ya elegiste dónde termina el cruce. Ahora toca un número a la izquierda del corte.');
    const s=sumR(a,m,k);if(s<cb.rs)return RV.err(`Desde el corte hasta ${esc(a[k])} se suma ${s}, pero terminando en otra posición se llega a ${cb.rs}. Busca la suma acumulada más grande a la derecha.`);
    x.r=k;RV.msg(`✓ La mejor parte derecha del cruce es ${list(a.slice(m,k+1))}, con suma ${s}.`+(x.l==null?' Ahora elige dónde empieza a la izquierda.':''))}
  if(x.l!=null&&x.r!=null){const L=n.kids[0].n.best,R=n.kids[1].n.best,c={lo:x.l,hi:x.r,sum:sumR(a,x.l,x.r)};
    n.cand=[['izquierda',L.sum,{...L}],['cruce',c.sum,c],['derecha',R.sum,{lo:R.lo+m,hi:R.hi+m,sum:R.sum}]];n.state='pick';
    RV.msg(`✓ El mejor que cruza el corte es ${sub(a,c)}, con suma ${c.sum}. Ahora <b>toca el mayor</b> de los tres candidatos: izquierda, cruce y derecha.`)}
  return true}

// Combinar: quedarse con el mayor de los tres candidatos
function pickWin(n,t){const a=n.svals,c=n.cand.find(q=>q[0]===t);if(!c)return null;const mx=Math.max(...n.cand.map(q=>q[1]));
  if(c[1]<mx){const w=n.cand.find(q=>q[1]===mx);return RV.err(`${t==='cruce'?'El que cruza':'El de la '+t} suma ${c[1]}, pero ${w[0]==='cruce'?'el que cruza':'el de la '+w[0]} suma ${mx}: hay que quedarse con el mayor.`)}
  n.win=t;n.best=c[2];n.state='done';n.comb=true;n.x=null;
  const txt=`El máximo entre izquierda (${n.cand[0][1]}), cruce (${n.cand[1][1]}) y derecha (${n.cand[2][1]}) es ${mx}: gana ${t==='cruce'?'el que cruza':'el de la '+t}, ${sub(a,c[2])}.`;
  if(n===S().root)RV.msg(`¡Listo! ${txt}`);else{RV.msg('✓ '+txt);RV.afterDone(n)}
  return true}

RV.def('maxsub',{name:'Subarreglo máximo',title:'Subarreglo máximo interactivo',h1:'Subarreglo máximo',sample:'-2, 1, -3, 4, -1, 2, 1, -5, 4',label:'Arreglo de entrada (números separados por coma, pueden ser negativos)',
  intro:'<p><b>Entrada:</b> un arreglo A de n números enteros, positivos y negativos.</p><p><b>Salida:</b> el subarreglo contiguo A[i..j] cuya suma es la mayor posible, y esa suma. Por ejemplo, en [−2, 1, −3, 4, −1, 2, 1, −5, 4] es [4, −1, 2, 1], con suma 6.</p><p><b>Idea:</b> se corta por la mitad. El mejor subarreglo está entero a la izquierda, entero a la derecha o cruza el corte; se resuelve cada mitad recursivamente y se combina con el máximo de los tres casos.</p>',
  desc:'Toca un subarreglo para seleccionarlo. Córtalo por la mitad deslizando el dedo y resuelve las mitades; para combinar, calcula tú el caso que cruza el corte y toca el mayor de los tres.',
  lesson:{pasos:[
    ['Dividir','Se corta el arreglo por la <b>mitad</b>.'],
    ['Resolver 🎁','Se busca el mejor subarreglo de cada mitad con una <b>llamada recursiva</b>.'],
    ['Combinar','El mejor está entero a la izquierda, entero a la derecha o <b>cruza el corte</b>. Se calcula el que cruza (la mejor suma que termina justo antes del corte más la mejor que empieza justo después) y se toma el <b>mayor</b> de los tres.'],
    ['Caso base','Con un solo número, el mejor subarreglo es ese número.']]},
  doneRoot:'Subarreglo máximo encontrado',doneSub:'Subproblema resuelto',
  parse:RV.parseNums,
  random(){let v;do v=Array.from({length:8},()=>Math.floor(Math.random()*19)-9);while(!v.some(x=>x>0)||!v.some(x=>x<0));return v.join(', ')},
  fresh(v){const st=RV.newState();st.root=mk(v.map(RV.key));st.sel=st.root.id;
    st.msg='Arreglo listo. <b>Córtalo por la mitad</b> deslizando el dedo de arriba hacia abajo entre los dos elementos del medio.'},
  top(n,live){const top=` data-top="${n.id}"`;
    if(n.how==='rec')return RV.srow(n.orig,'',top)+RV.dn('recursivo')+resRow(n,live,'');
    if(n.kids)return RV.srow(n.svals,k=>k===n.mid?'cutat':'',top+` data-src="${n.id}"`);
    if(n.state==='done')return resRow(n,live,top);
    return RV.row(n.items,{live,attr:top+(live?` data-cut="${n.id}"`:'')})},
  bottom(n,live){const a=n.svals,m=n.mid;
    if(n.state==='cross'||n.state==='pick'){const x=n.x,cb=crossBest(a,m),tap=n.state==='cross';
      const c=k=>(x.l!=null&&k>=x.l&&k<m?'lo':x.r!=null&&k>=m&&k<=x.r?'hi':'')+(k===m?' cutat':'')+(tap&&n.hint&&((x.l==null&&k===cb.lo)||(x.r==null&&k===cb.hi))?' sw':'');
      let h=`<div class="arr" data-cmb="${n.id}">${a.map((v,k)=>`<span class="c ${c(k)}"${tap?` data-drag data-x="${k}" data-p="${n.id}"`:''}>${esc(v)}</span>`).join('')}</div>`
        +RV.ptr(a.length,k=>k<m?String(sumR(a,k,m-1)):String(sumR(a,m,k)))+RV.cap('cruce: suma acumulada desde el corte');
      if(n.state==='pick')h+=`<div class="cand">${n.cand.map(([t,s])=>`<span class="chip" data-drag data-p="${n.id}" data-cand="${t}">${t} <b>${esc(s)}</b></span>`).join('')}</div>`;
      return h}
    if(!n.comb)return'';
    return`<div class="cand" data-cmb="${n.id}">${n.cand.map(([t,s])=>`<span class="${t===n.win?'win':''}">${t} <b>${esc(s)}</b></span>`).join('<i>·</i>')}</div>`+resRow(n,live,'')},
  // Combinar: primero el cruce (a mano), luego tocar el mayor de los tres
  toCombine(n){n.state='cross';n.x={l:null,r:null};n.hint=false;
    return'Izquierda y derecha ya están resueltas. Falta el mejor subarreglo que <b>cruza el corte</b>: debe terminar justo antes del corte por la izquierda y empezar justo después por la derecha. Toca dónde empieza a la izquierda y dónde termina a la derecha; debajo de cada número está la suma desde el corte.'},
  bar(n,root){const B=RV.B;
    if(n.state==='raw')return[RV.tip('✂ Corta por la mitad deslizando el dedo'),!root&&B('rec','🎁 Resolver recursivamente')];
    if(n.state==='pick')return[RV.tip('Toca el mayor de los tres candidatos')];
    return[RV.tip('Toca dónde empieza (izquierda) y dónde termina (derecha) el cruce'),B('hint','Pista')]},
  act(n,a){
    if(a==='hint'){n.hint=true;RV.msg('Pista: debajo de cada número está la suma desde el corte hasta él. A cada lado, elige el número con la suma más grande.');return null}
    if(a==='rec'){n.orig=vals(n.items);n.how='rec';n.best=brute(n.orig);n.state='done';
      RV.msg(`Llamada recursiva: el subarreglo máximo de ${list(n.items)} es ${sub(n.orig,n.best)}, con suma ${n.best.sum}.`);RV.afterDone(n);return true}},
  cutTip:()=>'Para cortar, desliza el dedo de arriba hacia abajo entre los dos elementos del medio.',
  cut(n,pos){const len=n.items.length,ok=[Math.floor(len/2),Math.ceil(len/2)];
    if(pos.gap<=0||pos.gap>=len)return RV.err('Corta entre dos elementos del arreglo.');
    if(!ok.includes(pos.gap))return RV.err(`Se corta justo por la mitad, para que las dos partes tengan ${ok[0]===ok[1]?ok[0]+' elementos cada una':ok[0]+' y '+ok[1]+' elementos'}. Ese corte deja ${pos.gap} y ${len-pos.gap}.`);
    const m=pos.gap;n.svals=vals(n.items);n.mid=m;n.kids=[{n:mk(n.items.slice(0,m))},{n:mk(n.items.slice(m))}];n.state='split';
    const t=n.kids.some(k=>k.n.state!=='done');
    return RV.msg(`✂ Cortado por la mitad: ${list(n.kids[0].n.items)} y ${list(n.kids[1].n.items)}. Con un solo elemento, el subarreglo máximo es ese mismo elemento. `+(t?'Toca una mitad para resolverla.':RV.toCombine(n)))},
  onDrag(n,{el}){if(n.state==='cross')return pickCross(n,+el.dataset.x);if(n.state==='pick')return pickWin(n,el.dataset.cand);return null},
  selMsg:n=>({raw:'Subarreglo seleccionado. ¿Cortarlo por la mitad o resolverlo recursivamente?',split:'Cuando ambas mitades estén resueltas, se combinan.',cross:'Calculando el cruce.',pick:'Elige el mayor de los tres candidatos.',done:'Este subproblema ya está resuelto.'})[n.state]
});
}
