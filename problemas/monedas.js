// Cambio de monedas (programación dinámica)
// · Decisión que genera las ramas: ¿cuál es la última moneda? Se arrastra una moneda de la bandeja al nodo
//   "Entregar vuelto $M" y se crea la rama con el vuelto M − moneda (hay que crear todas las del nivel).
// · Caso base: vuelto $0 → 0 monedas; si ninguna moneda cabe → no se puede (∞).
// · Combina: se escoge la rama con menos monedas y se le agrega la moneda de esa rama (1 + mínimo).
{
const {esc}=RV,S=()=>RV.st;
const INF=1e9,fv=v=>v>=INF?'∞':String(v); // 1e9 y no Infinity: el estado se guarda como JSON
const plural=v=>v>=INF?'∞ (no se puede)':v+(v===1?' moneda':' monedas');
function dp(m,coins,memo={}){if(m===0)return{val:0,coin:null};if(memo[m])return memo[m];let b={val:INF,coin:null};
  for(const c of coins)if(c<=m){const r=dp(m-c,coins,memo);if(1+r.val<b.val)b={val:Math.min(INF,1+r.val),coin:c}}return memo[m]=b}
function mk(m,via=null){const coins=S().coins;
  if(m===0)return RV.mk({m,via,state:'done',base:true,best:{val:0,coin:null}});
  if(coins.every(c=>c>m))return RV.mk({m,via,state:'done',base:true,best:{val:INF,coin:null}});
  return RV.mk({m,via,state:'raw'})}
const used=n=>(n.kids||[]).map(k=>k.n.via);

// Monedas dibujadas: cada valor con su forma y metal
function coinSvg(c,i,s){const r=s/2-2,cx=s/2,cy=s/2,k=i%5,pal=[['#d08a4c','#8c5426'],['#d4d7dc','#868b93'],['#e2bd52','#9b7a1c'],['#e2bd52','#9b7a1c'],['#cfd3d8','#7d838c']][k];
  const pts=(n,f)=>Array.from({length:n},(_,j)=>{const a=-Math.PI/2+2*Math.PI*j/n,q=f(j);return`${(cx+q*Math.cos(a)).toFixed(1)},${(cy+q*Math.sin(a)).toFixed(1)}`}).join(' ');
  const st=`fill="${pal[0]}" stroke="${pal[1]}" stroke-width="2" stroke-linejoin="round"`;
  const sh=k===1?`<polygon points="${pts(28,j=>j%2?r*.9:r)}" ${st}/>`:k===2?`<polygon points="${pts(7,()=>r)}" ${st}/>`:k===4?`<polygon points="${pts(10,()=>r)}" ${st}/>`:`<circle cx="${cx}" cy="${cy}" r="${r}" ${st}/>`;
  const inner=k===3?`<circle cx="${cx}" cy="${cy}" r="${r*.62}" fill="#cfd3d8" stroke="#868b93" stroke-width="1.5"/>`:`<circle cx="${cx}" cy="${cy}" r="${r*.78}" fill="none" stroke="${pal[1]}" stroke-opacity=".5"/>`;
  return`<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true">${sh}${inner}<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Geist,system-ui,sans-serif" font-weight="700" font-size="${(s*(String(c).length>1?.27:.32)).toFixed(1)}" fill="#2a2116">$${c}</text></svg>`}
const cIdx=c=>S().coins.indexOf(c);
const res=n=>`<div class="arr"><span class="fx ok">$${n.m} → ${plural(n.best.val)}</span></div>`;

function give(n,c){const p=RV.parentOf(n.id);
  if(p&&p.state==='gen')return RV.err('Antes de seguir, completa este nivel: falta considerar otra moneda que también podría ser la última.');
  if(n.state==='done')return RV.err('Ese vuelto ya está resuelto.');
  if(c>n.m)return RV.err(`La moneda de $${c} es mayor que el vuelto de $${n.m}: no puede ser la última moneda.`);
  if(used(n).includes(c))return RV.err(`Ya existe la rama en que la última moneda es $${c}.`);
  n.kids=n.kids||[];n.kids.push({n:mk(n.m-c,c)});n.kids.sort((a,b)=>a.n.via-b.n.via);
  const done=missing(n).length===0;n.state=done?'split':'gen';
  const t=`✓ Si la última moneda es $${c}, falta entregar $${n.m} − $${c} = $${n.m-c}: nueva rama.`;
  return RV.msg(done?t+` Nivel completo: ya consideraste todas las monedas que pueden ser la última. `+(n.kids.some(k=>k.n.state!=='done')?'Toca una rama para resolverla.':RV.toCombine(n)):t+' ¿Hay otra moneda que también podría ser la última? Hay que considerarlas todas antes de bajar al siguiente nivel.')}
const missing=n=>S().coins.filter(c=>c<=n.m&&!used(n).includes(c));

// Combinar, paso 1: escoger la rama con menos monedas
function pick(n,x){const ks=n.kids.map(k=>k.n.best.val),mn=Math.min(...ks),v=ks[x],c=n.kids[x].n.via;
  if(mn>=INF){n.pick=x;n.best={val:INF,coin:null};n.state='done';n.comb=true;
    const t=`Ninguna rama puede entregar su vuelto, así que el vuelto de $${n.m} tampoco se puede (∞).`;
    if(n===S().root)return RV.msg(t);RV.msg('✓ '+t);RV.afterDone(n);return true}
  if(v>mn){const w=n.kids[ks.indexOf(mn)].n.via;return RV.err(`La rama de $${c} usa ${plural(v)}, pero la de $${w} usa ${plural(mn)}: buscamos la que usa <b>menos</b>.`)}
  n.pick=x;n.state='add';
  return RV.msg(`✓ La rama de $${c} es la que usa menos: ${plural(v)}. Ahora <b>agrégale la moneda de esa rama</b>: arrastra la moneda de $${c} desde la bandeja al espacio punteado.`)}
// Combinar, paso 2: agregarle la moneda de esa rama
function addCoin(n,c){if(n.state==='pick')return RV.err('Primero escoge la rama con menos monedas: toca su resultado aquí abajo.');
  const k=n.kids[n.pick].n,via=k.via,v=k.best.val;
  if(c!==via)return RV.err(`La rama que escogiste es la de $${via}: esa es su última moneda, no la de $${c}.`);
  n.best={val:v+1,coin:via};n.state='done';n.comb=true;
  const t=`Vuelto de $${n.m}: ${plural(v)} de la rama + 1 moneda de $${via} = ${plural(v+1)}.`;
  if(n===S().root)return RV.msg(`¡Listo! ${t}`);RV.msg('✓ '+t);RV.afterDone(n);return true}

RV.def('monedas',{name:'Cambio de monedas (PD)',title:'Cambio de monedas interactivo',h1:'Cambio de monedas',sample:'1, 3, 4; 6',label:'Monedas y monto separados por punto y coma, por ejemplo 1, 3, 4; 6',
  intro:'<p><b>Entrada:</b> los valores de las monedas disponibles (hay cantidad ilimitada de cada una) y un vuelto M por entregar.</p><p><b>Salida:</b> la menor cantidad de monedas que suman exactamente M. Por ejemplo, con monedas de $1, $3 y $4 y un vuelto de $6, la respuesta es 2 monedas: $3 + $3.</p><p><b>Idea (programación dinámica):</b> la última moneda que se entrega es alguna de las disponibles, y cada opción deja un vuelto más chico por entregar. Esos vueltos son los subproblemas; se resuelven y se combinan para obtener la respuesta.</p>',
  desc:'Arrastra una moneda de la bandeja al nodo: se crea la rama en que esa es la última moneda, con la moneda sobre la flecha. Completa todas las ramas de un nivel antes de bajar al siguiente; luego resuelve las ramas, escoge la que usa menos monedas y agrégale su moneda.',
  lesson:{pasos:[
    ['Decisión','¿Cuál es la <b>última moneda</b>? Cada moneda que cabe en el vuelto M es una rama, con un vuelto más chico: <b>M − moneda</b>. Se revisan todas.'],
    ['Resolver 🎁','Cada vuelto más chico es el mismo problema: se resuelve con una <b>llamada recursiva</b>.'],
    ['Combinar','Se escoge la rama con <b>menos monedas</b> y se le agrega la moneda de esa rama: <b>1 + mínimo</b>.'],
    ['Caso base','Vuelto <b>$0</b> → 0 monedas. Si ninguna moneda cabe en el vuelto, no se puede entregar (∞).']],
    extra:'<p><b>Función de recurrencia:</b></p><p class="rec">C(0) = 0<br>C(M) = 1 + mín { C(M − c) : c ≤ M }</p><p><b>Subestructura óptima:</b> la mejor forma de entregar M se arma con la mejor forma de entregar uno de los vueltos más chicos.</p>'},
  doneRoot:'Mínimo encontrado',doneSub:'Vuelto resuelto',dropTip:'Suelta la moneda sobre el nodo de un vuelto (el recuadro punteado).',
  parse(s){const p=s.split(/[;|]/);if(p.length!==2)return'Escribe las monedas y el monto separados por punto y coma, por ejemplo 1, 3, 4; 6.';
    const c=[...new Set(p[0].split(/[\s,$\[\]{}]+/).filter(Boolean).map(Number))].sort((a,b)=>a-b),m=Number(p[1].replace('$','').trim());
    if(!c.length||c.some(x=>!Number.isInteger(x)||x<1||x>50))return'Las monedas deben ser enteros entre 1 y 50.';
    if(c.length>5)return'Usa a lo más 5 monedas distintas.';
    if(!Number.isInteger(m)||m<1||m>20)return'El monto debe ser un entero entre 1 y 20.';return{c,m}},
  random(){const P=[[1,3,4],[1,5,6],[1,2,5],[2,3],[1,4,5]],c=P[Math.floor(Math.random()*P.length)];return c.join(', ')+'; '+(5+Math.floor(Math.random()*4))},
  fresh(v){const st=RV.newState();st.coins=v.c;st.root=mk(v.m);st.sel=st.root.id;
    st.msg=st.root.state==='raw'?`Hay que entregar un vuelto de $${v.m}. <b>Arrastra una moneda</b> de la bandeja al nodo: se crea la rama en que esa es la última moneda.`:'Este vuelto ya es un caso base.'},
  tray:()=>'<small>Arrastra una moneda a un nodo</small>'+S().coins.map((c,i)=>`<span class="coinp" data-drag data-p="*" data-c="${c}" role="button" aria-label="Moneda de $${c}">${coinSvg(c,i,Math.min(66,46+i*5))}</span>`).join(''),
  top(n,live){const p=RV.parentOf(n.id),drop=live&&(n.state==='raw'||n.state==='gen')&&!(p&&p.state==='gen');
    let h=`<div class="arr" data-top="${n.id}"${n.kids?` data-src="${n.id}"`:''}><span class="fx"${drop?` data-drop data-p="${n.id}"`:''}>Entregar vuelto <b>$${n.m}</b></span></div>`;
    if(n.how==='rec')h+=RV.dn('recursivo')+res(n);
    return h},
  baseSol:n=>RV.dn('caso base')+res(n),
  bottom(n){const br=(k,x,a='')=>`<span class="chip${n.comb&&x===n.pick?' win':''}"${a}>rama $${k.n.via}: <b>${fv(k.n.best.val)}</b></span>`;
    if(n.state==='pick')return`<div class="cand" data-cmb="${n.id}">${n.kids.map((k,x)=>br(k,x,` data-drag data-p="${n.id}" data-pick="${x}"`)).join('')}</div>`+RV.cap('escoge la rama con menos monedas');
    if(n.state==='add'){const k=n.kids[n.pick];
      return`<div class="cand" data-cmb="${n.id}"><span class="chip win">rama $${k.n.via}: <b>${fv(k.n.best.val)}</b> + <span class="slot" data-drop data-p="${n.id}">moneda</span></span></div>`+RV.cap('agrégale la moneda de esa rama')}
    if(!n.comb)return'';
    const k=n.kids[n.pick];
    return`<div class="cand" data-cmb="${n.id}">${n.kids.map((k,x)=>br(k,x)).join('<i>·</i>')}</div>`+(n.best.val<INF?`<div class="sum">${fv(k.n.best.val)} + 1 moneda de $${k.n.via} = <b>${fv(n.best.val)}</b></div>`:'')+res(n)},
  edge:(n,x)=>{const c=n.kids[x].n.via;return`<span title="La última moneda es $${c}">${coinSvg(c,cIdx(c),40)}</span>`},
  locked(n){const p=RV.parentOf(n.id);return p&&p.state==='gen'?'Antes de seguir, completa este nivel: falta considerar otra moneda que también podría ser la última.':''},
  // Combinar: escoger la rama con menos monedas y agregarle su moneda
  toCombine(n){n.state='pick';return'Todas las ramas están resueltas. <b>Escoge</b> la rama que entrega su vuelto con menos monedas: toca su resultado aquí abajo.'},
  bar(n,root){
    if(n.state==='gen')return[RV.tip('Pásale todas las monedas que pueden ser la última')];
    if(n.state==='pick')return[RV.tip('Toca la rama que usa menos monedas')];
    if(n.state==='add')return[RV.tip('Arrastra la moneda de esa rama desde la bandeja')];
    return[RV.tip('Arrastra una moneda de la bandeja al nodo'),!root&&RV.B('rec','🎁 Resolver recursivamente')]},
  act(n,a){if(a==='rec'){n.how='rec';n.best=dp(n.m,S().coins);n.state='done';
    RV.msg(`Llamada recursiva: el vuelto de $${n.m} se entrega con ${plural(n.best.val)}.`);RV.afterDone(n);return true}},
  onDrag(n,{el}){
    if(el.dataset.p==='*'){const c=+el.dataset.c;return n.state==='pick'||n.state==='add'?addCoin(n,c):give(n,c)}
    if(n.state==='pick'&&el.dataset.pick!=null)return pick(n,+el.dataset.pick);
    return null},
  selMsg:n=>({raw:'Vuelto seleccionado. Arrástrale una moneda, tócala en la bandeja o resuélvelo recursivamente.',gen:'Faltan ramas en este nivel: pásale las otras monedas que pueden ser la última.',split:'Resuelve sus ramas; con todas resueltas, escoge la que usa menos monedas.',pick:'Escoge la rama que usa menos monedas.',add:'Agrégale la moneda de la rama escogida.',done:'Este vuelto ya está resuelto.'})[n.state]
});
}
