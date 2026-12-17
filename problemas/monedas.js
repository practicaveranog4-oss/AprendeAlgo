// Cambio de monedas (programación dinámica)
// · Decisión que genera las ramas: ¿cuál es la última moneda? Se arrastra una moneda de la bandeja al nodo
//   "Entregar vuelto $M" y se crea la rama con el vuelto M − moneda (hay que crear todas las del nivel).
// · Caso base: vuelto $0 → ninguna moneda; si ninguna moneda cabe → no se puede.
// · Combina: se escoge la solución con menos monedas y se le agrega la moneda de su acción (1 + mínimo).
{
const {esc}=RV,S=()=>RV.st;
const INF=1e9,fv=v=>v>=INF?'∞':String(v); // 1e9 y no Infinity: el estado se guarda como JSON
const plural=v=>v>=INF?'∞ (no se puede)':v+(v===1?' moneda':' monedas');
function dp(m,coins,memo={}){if(m===0)return{val:0,coin:null,coins:[]};if(memo[m])return memo[m];let b={val:INF,coin:null,coins:[]};
  for(const c of coins)if(c<=m){const r=dp(m-c,coins,memo);if(1+r.val<b.val)b={val:Math.min(INF,1+r.val),coin:c,coins:[...r.coins,c]}}return memo[m]=b}
function mk(m,via=null){const coins=S().coins;
  if(m===0)return RV.mk({m,via,state:'done',base:true,best:{val:0,coin:null,coins:[]}});
  if(coins.every(c=>c>m))return RV.mk({m,via,state:'done',base:true,best:{val:INF,coin:null,coins:[]}});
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
// Resultado: las monedas que se entregan, dibujadas una sobre otra
// Resultado: solo las monedas que se entregan, dibujadas una sobre otra
const coinsH=(cs,s=38)=>`<span class="stk">${cs.map(c=>coinSvg(c,cIdx(c),s)).join('')}</span>`;
const stack=(n,s)=>n.best.val>=INF?'<span class="nope" title="No se puede entregar">✗</span>':(n.best.coins||[]).length?coinsH(n.best.coins,s):'<span class="nope" title="Ninguna moneda">∅</span>';
// La caja de la solución de un nodo. Si su padre está combinando (ctx.pick), se toca para escogerla; la escogida queda marcada (ctx.win)
const solBox=(n,body,ctx,attr='')=>`<div class="arr"${attr}><span class="fx sol${ctx&&ctx.pick?' pk':''}${ctx&&ctx.win?' win':''}"${ctx&&ctx.pick?` data-drag data-k="${ctx.x}" data-p="${ctx.pick}"`:''} title="${ctx&&ctx.pick?'Escoger esta solución':n.best?plural(n.best.val):'Solución escogida + moneda de la acción'}">${body}</span></div>`;
const res=(n,ctx)=>solBox(n,stack(n),ctx);
// Una rama: la mejor solución del vuelto que queda + la moneda escogida
const branch=(k,s)=>`${stack(k.n,s)}<b class="pl">+</b>${coinsH([k.n.via],s)}`;

function give(n,c){const p=RV.parentOf(n.id);
  if(p&&p.state==='gen')return RV.err('Antes de seguir, completa este nivel: falta considerar otra moneda que también podría ser la última.');
  if(n.state==='done')return RV.err('Ese vuelto ya está resuelto.');
  if(c>n.m)return RV.err(`La moneda de $${c} es mayor que el vuelto de $${n.m}: no puede ser la última moneda.`);
  if(used(n).includes(c))return RV.err(`Ya existe la rama en que la última moneda es $${c}.`);
  n.kids=n.kids||[];n.kids.push({n:mk(n.m-c,c)});n.kids.sort((a,b)=>a.n.via-b.n.via);
  const done=missing(n).length===0;n.state=done?'split':'gen';
  const t=`✓ Si la última moneda es $${c}, falta entregar $${n.m} − $${c} = $${n.m-c}: nueva rama.`;
  return RV.msg(done?t+` Nivel completo: ya consideraste todas las monedas que pueden ser la última. `+(n.kids.some(k=>k.n.state!=='done')?'Toca una rama para resolverla.':READY):t+' ¿Hay otra moneda que también podría ser la última? Hay que considerarlas todas antes de bajar al siguiente nivel.')}
const READY='Todas las ramas están resueltas. <b>¿Cuál solución escogerías?</b> Arrástrala desde su rama al nodo de la solución (o tócala) y después agrégale la moneda de su acción.';
const missing=n=>S().coins.filter(c=>c<=n.m&&!used(n).includes(c));

function pick(n,x){if(n.state!=='split'||!RV.ready(n))return null;const k=n.kids[x].n,m=Math.min(...n.kids.map(q=>q.n.best.val));
  if(m>=INF){n.best={val:INF,coin:null,coins:[]};n.state='done';n.comb=true;RV.msg(`Ninguna rama tiene solución: el vuelto de $${n.m} no se puede entregar.`);RV.afterDone(n);return true}
  if(k.best.val>=INF)return RV.err('Esa rama no tiene solución: no se puede entregar ese vuelto.');
  if(k.best.val>m)return RV.err(`Esa solución usa ${k.best.val} ${k.best.val===1?'moneda':'monedas'}, y hay otra rama que usa menos. Buscamos entregar el vuelto con la menor cantidad de monedas.`);
  n.pick=x;n.state='add';return RV.msg(`✓ Escogiste la solución con menos monedas. Ahora <b>agrégale la moneda de la acción</b> de esa rama: arrástrala desde la flecha o desde la bandeja al espacio punteado.`)}
function addCoin(n,c){const k=n.kids[n.pick].n;
  if(c!==k.via)return RV.err(`Esa no es la moneda de la acción de esta rama. La rama que escogiste es la que deja un vuelto de $${k.m}: ¿qué moneda se entregó para llegar ahí?`);
  n.best={val:k.best.val+1,coin:c,coins:[...k.best.coins,c]};n.state='done';n.comb=true;
  const t=`Vuelto de $${n.m}: la mejor solución de $${k.m} más la moneda de $${c}.`;
  if(n===S().root)RV.msg(`¡Listo! ${t}`);else{RV.msg('✓ '+t);RV.afterDone(n)}return true}

RV.def('monedas',{name:'Cambio de monedas (PD)',title:'Cambio de monedas interactivo',h1:'Cambio de monedas',sample:'1, 3, 4; 6',label:'Monedas y monto separados por punto y coma, por ejemplo 1, 3, 4; 6',
  intro:'<p><b>Entrada:</b> los valores de las monedas disponibles (hay cantidad ilimitada de cada una) y un vuelto M por entregar.</p><p><b>Salida:</b> la menor cantidad de monedas que suman exactamente M. Por ejemplo, con monedas de $1, $3 y $4 y un vuelto de $6, la respuesta es 2 monedas: $3 + $3.</p><p><b>Idea (programación dinámica):</b> la última moneda que se entrega es alguna de las disponibles, y cada opción deja un vuelto más chico por entregar. Esos vueltos son los subproblemas; se resuelven y se combinan para obtener la respuesta.</p>',
  desc:'Arrastra una moneda de la bandeja al nodo: se crea la rama en que esa es la última moneda, con la moneda sobre la flecha. Completa todas las ramas de un nivel antes de bajar al siguiente. Para combinar, escoge la solución de una rama y arrástrale la moneda de su acción.',
  lesson:{pasos:[
    ['Decisión','¿Cuál es la <b>última moneda</b>? Cada moneda que cabe en el vuelto M es una rama, con un vuelto más chico: <b>M − moneda</b>. Se revisan todas.'],
    ['Resolver','Cada vuelto más chico es el mismo problema: se resuelve con una <b>llamada recursiva</b>.'],
    ['Combinar','Se escoge la solución con <b>menos monedas</b> entre las ramas y se le agrega la moneda de su acción: <b>1 + mínimo</b>.'],
    ['Caso base','Vuelto <b>$0</b> → ninguna moneda. Si ninguna moneda cabe en el vuelto, no se puede entregar (∞).']],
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
  top(n,live,ctx){const p=RV.parentOf(n.id),drop=live&&(n.state==='raw'||n.state==='gen')&&!(p&&p.state==='gen');
    let h=`<div class="arr" data-top="${n.id}"${n.kids?` data-src="${n.id}"`:''}><span class="fx"${drop?` data-drop data-p="${n.id}"`:''}>Entregar vuelto <b>$${n.m}</b></span></div>`;
    if(n.how==='rec')h+=RV.dn('recursivo')+res(n,ctx);
    return h},
  baseSol:(n,live,ctx)=>RV.dn('caso base')+res(n,ctx),
  kid(n,x,live){if(n.state==='split'&&live&&RV.ready(n))return{ctx:{pick:n.id,x}};if((n.state==='add'||n.comb)&&x===n.pick)return{ctx:{win:true}};return{}},
  bottom(n,live,ctx){const k=n.pick!=null&&n.kids?n.kids[n.pick]:null,cmb=` data-cmb="${n.id}"`;
    if(n.state==='split'&&live&&RV.ready(n))return`<div class="arr"${cmb}><span class="fx sol pend" data-drop data-p="${n.id}" title="Arrastra o toca la solución que escogerías"><span class="q">?</span></span></div>`+RV.cap('solución: arrastra aquí la que escogerías');
    if(n.state==='add')return solBox(n,`${stack(k.n)}<b class="pl">+</b><span class="slot" data-drop data-p="${n.id}" title="Arrastra aquí la moneda de la acción"></span>`,null,cmb)+RV.cap('agrega la moneda de la acción');
    if(!n.comb)return'';
    return solBox(n,k&&n.best.val<INF?branch(k,38):stack(n),ctx,cmb)},
  edge:(n,x)=>{const c=n.kids[x].n.via,dr=n.state==='add';return`<span${dr?` data-drag data-c="${c}" data-p="${n.id}"`:''} title="La última moneda es $${c}">${coinSvg(c,cIdx(c),40)}</span>`},
  locked(n){const p=RV.parentOf(n.id);return p&&p.state==='gen'?'Antes de seguir, completa este nivel: falta considerar otra moneda que también podría ser la última.':''},
  readyMsg:READY,
  splitBar:(n,ok)=>[RV.tip(ok?'¿Cuál solución escogerías? Arrástrala al nodo de la solución':'Resuelve las ramas pendientes')],
  bar(n,root){if(n.state==='add')return[RV.tip('Arrastra la moneda de la acción al espacio punteado')];return n.state==='gen'?[RV.tip('Pásale todas las monedas que pueden ser la última')]:[RV.tip('Arrastra una moneda de la bandeja al nodo'),!root&&RV.B('rec','Resolver recursivamente')]},
  act(n,a){if(a==='rec'){n.how='rec';n.best=dp(n.m,S().coins);n.state='done';
    RV.msg(`Llamada recursiva: el vuelto de $${n.m} se entrega con ${plural(n.best.val)}.`);RV.afterDone(n);return true}},
  onDrag(n,{el,target,moved}){
    if(el.dataset.k!=null){if(moved&&!target){RV.msg('Suelta la solución en el nodo de la solución (el recuadro con ?).');return null}return pick(n,+el.dataset.k)}
    const c=+(el.dataset.c||el.querySelector('[data-c]')?.dataset.c);
    if(n.state==='add'){if(moved&&!target){RV.msg('Suelta la moneda en el espacio punteado.');return null}return addCoin(n,c)}
    if(el.dataset.p!=='*')return null;return give(n,c)},
  selMsg:n=>({raw:'Vuelto seleccionado. Arrástrale una moneda, tócala en la bandeja o resuélvelo recursivamente.',gen:'Faltan ramas en este nivel: pásale las otras monedas que pueden ser la última.',split:'Resuelve sus ramas; con todas resueltas, escoge una solución y agrégale la moneda de su acción.',add:'Agrega la moneda de la acción a la solución escogida.',done:'Este vuelto ya está resuelto.'})[n.state]
});
}

