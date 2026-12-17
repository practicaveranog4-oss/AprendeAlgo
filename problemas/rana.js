// La rana en la escalera (programación dinámica): ¿de cuántas formas sube n escalones saltando 1 o 2?
// · Decisión que genera las ramas: el primer salto. La rana se arrastra al escalón +1 o al +2; cada salto crea una rama
//   con la escalera que queda (n − 1 o n − 2). Hay que crear los dos antes de bajar; si falta 1 escalón, solo se salta 1.
// · Caso base: faltan 0 escalones → 1 forma (ya llegó).
// · Combina: se SUMAN las formas de las ramas, arrastrando el resultado de cada una a la casilla de suma.
{
const S=()=>RV.st;
const F=k=>{let a=1,b=1;for(let i=1;i<=k;i++)[a,b]=[b,a+b];return a}; // F(0)=1, F(1)=1, F(k)=F(k−1)+F(k−2)
const formas=v=>v===1?'1 forma':v+' formas';
const esc=k=>k===1?'1 escalón':k+' escalones';
const mk=(k,via=null)=>k===0?RV.mk({k,via,state:'done',base:true,best:1}):RV.mk({k,via,state:'raw'});
const has=(n,z)=>(n.kids||[]).some(q=>q.n.via===z);
const complete=n=>has(n,1)&&(has(n,2)||n.k<2);
const LOCK='Antes de seguir, completa este nivel: falta considerar el otro salto de la rana.';

// La escalera del nodo: la rana abajo y los escalones; mientras se decide, +1 y +2 reciben a la rana
function stairs(n,open){
  let h=`<div class="esc"><span class="rg"><span class="rn"${open?` data-drag data-rana="1" data-p="${n.id}"`:''} title="La rana">🐸</span></span>`;
  for(let j=1;j<=Math.max(n.k,open?2:0);j++){const out=j>n.k,z=open&&j<=2?` data-drop data-z="${j}" data-p="${n.id}"`:'';
    h+=`<span class="es${out?' fuera':''}${z?' dz':''}${open&&j<=2&&has(n,j)?' used':''}" style="height:${12+j*9}px"${z} title="${out?'Más allá del último escalón':'Escalón '+j}">${out?'✗':j<=2&&open?'+'+j:j}</span>`}
  return h+'</div>'}
// El resultado de un nodo; si su padre está sumando (ctx.add), se arrastra a la casilla de suma
const box=(body,ctx,attr='')=>`<div class="arr"${attr}><span class="fx ${ctx&&ctx.add!=null?'sol pk':'ok'}${ctx&&ctx.used?' usd':''}"${ctx&&ctx.add!=null?` data-drag data-r="${ctx.x}" data-p="${ctx.add}" title="Arrastra este resultado a la suma"`:''}>${body}</span></div>`;
const res=(n,ctx)=>box(formas(n.best),ctx);

function decide(n,z){const p=RV.parentOf(n.id);
  if(p&&p.state==='gen')return RV.err(LOCK);
  if(n.state!=='raw'&&n.state!=='gen')return RV.err('Los dos saltos de este nodo ya están considerados.');
  if(z===2&&n.k<2)return RV.err(`Falta 1 solo escalón: con un salto de 2 la rana se pasaría del último escalón. Desde aquí solo puede saltar 1.`);
  if(has(n,z))return RV.err(`Ya existe la rama en que el primer salto es de ${z}.`);
  n.kids=n.kids||[];n.kids.push({n:mk(n.k-z,z)});n.kids.sort((a,b)=>a.n.via-b.n.via);
  const t=`✓ Si el primer salto es de ${z}, faltan ${n.k} − ${z} = ${esc(n.k-z)}: nueva rama.`;
  if(!complete(n)){n.state='gen';return RV.msg(t+` ¿Qué otro salto puede dar la rana? Hay que considerar los dos antes de bajar al siguiente nivel.`)}
  n.state='split';
  return RV.msg(t+(n.k<2?' (Con 1 escalón no se puede saltar 2.)':'')+' Nivel completo. '+(n.kids.some(k=>k.n.state!=='done')?'Toca una rama para resolverla.':RV.toCombine(n)))}

// Combinar: sumar las formas de todas las ramas
function add(n,x,target,moved){
  if(moved&&!target){RV.msg('Suelta el resultado en la casilla de suma (el recuadro con ?).');return null}
  if(n.added.includes(x))return RV.err('Esa rama ya está en la suma.');
  n.added.push(x);const k=n.kids[x].n;
  if(n.added.length<n.kids.length)
    return RV.msg(`✓ ${formas(k.best)} ${k.best===1?"empieza":"empiezan"} con un salto de ${k.via}. Las que empiezan con el otro salto también llegan arriba, así que también cuentan: arrastra esa rama a la suma.`);
  const vs=n.added.map(i=>n.kids[i].n.best);n.best=vs.reduce((a,b)=>a+b,0);n.state='done';n.comb=true;
  const t=`Con ${esc(n.k)}: ${vs.length>1?vs.join(' + ')+' = ':''}${formas(n.best)}. Cada forma empieza con un salto de 1 o de 2, por eso se suman las ramas.`;
  if(n===S().root){RV.msg('¡Listo! '+t);return true}RV.msg('✓ '+t);RV.afterDone(n);return true}

RV.def('rana',{name:'Rana en la escalera (PD)',title:'La rana en la escalera',h1:'La rana en la escalera',sample:'4',label:'Cantidad de escalones (entre 1 y 7)',
  intro:'<p><b>Entrada:</b> una escalera de <b>n escalones</b>. La rana parte abajo y en cada salto sube <b>1 o 2 escalones</b>.</p><p><b>Salida:</b> la <b>cantidad de formas distintas</b> de llegar justo al escalón n. Por ejemplo, con n = 4 hay 5 formas: 1+1+1+1, 1+1+2, 1+2+1, 2+1+1 y 2+2.</p><p><b>Idea (programación dinámica):</b> el primer salto es de 1 o de 2. Cada opción deja una escalera más corta por subir, que es el mismo problema más chico.</p>',
  desc:'En cada nodo, arrastra la rana al escalón +1 o al +2: cada salto crea una rama con la escalera que queda. Considera los dos saltos antes de bajar al siguiente nivel. Para combinar, arrastra el resultado de cada rama a la casilla de suma.',
  lesson:{pasos:[
    ['Decisión','¿Cuál es el <b>primer salto</b>? Si es de 1, faltan <b>n − 1</b> escalones; si es de 2, faltan <b>n − 2</b>. Si falta 1 solo escalón, solo se puede saltar 1.'],
    ['Resolver','Cada escalera más corta es el mismo problema: se resuelve con una <b>llamada recursiva</b>.'],
    ['Combinar','Se <b>suman</b> las formas de las ramas. Aquí no se escoge una: cada forma de llegar empieza con un salto de 1 o con uno de 2, y todas cuentan.'],
    ['Caso base','Faltan <b>0</b> escalones → <b>1 forma</b>: la rana ya llegó y no salta más.']],
    extra:'<p><b>Función de recurrencia:</b></p><p class="rec">F(0) = 1<br>F(1) = 1<br>F(n) = F(n − 1) + F(n − 2)</p><p>Es la recurrencia de <b>Fibonacci</b>. En programación dinámica no siempre se combina con mínimo o máximo: cuando se <b>cuentan</b> formas, se suma.</p>'},
  doneRoot:'Formas contadas',doneSub:'Subproblema resuelto',dropTip:'Suelta la rana en el escalón +1 o en el +2.',
  parse(s){const k=Number(String(s).trim());if(!Number.isInteger(k)||k<1||k>7)return'Escribe la cantidad de escalones: un entero entre 1 y 7.';return k},
  random:()=>String(3+Math.floor(Math.random()*4)),
  fresh(k){const st=RV.newState();st.root=mk(k);st.sel=st.root.id;
    st.msg=`La rana tiene que subir ${esc(k)}. Decide su primer salto: <b>arrástrala</b> al escalón +1 o al +2. Hay que considerar los dos saltos.`},
  top(n,live,ctx){const p=RV.parentOf(n.id),open=live&&(n.state==='raw'||n.state==='gen')&&!(p&&p.state==='gen');
    let h=`<div data-top="${n.id}"${n.kids?` data-src="${n.id}"`:''}><div class="arr"><span class="fx">${n.k?`Faltan <b>${esc(n.k)}</b>`:'Ya llegó: faltan <b>0</b>'}</span></div>${stairs(n,open)}</div>`;
    if(n.how==='rec')h+=RV.dn('recursivo')+res(n,ctx);
    return h},
  baseSol:(n,live,ctx)=>RV.dn('caso base')+res(n,ctx),
  kid(n,x,live){if(n.state==='sum')return n.added.includes(x)?{ctx:{used:true}}:live?{ctx:{add:n.id,x}}:{};return{}},
  bottom(n,live,ctx){const vs=(n.added||[]).map(x=>n.kids[x].n.best);
    if(n.state==='sum'){const rest=n.kids.length-vs.length;
      return`<div class="arr" data-cmb="${n.id}"><span class="fx sol pend" data-drop data-p="${n.id}" title="Arrastra aquí el resultado de cada rama">${vs.join(' + ')}${rest?(vs.length?' + ':'')+'<span class="q">?</span>':''}</span></div>`+RV.cap('suma: arrastra aquí el resultado de cada rama')}
    if(!n.comb)return'';
    return box(`${vs.length>1?vs.join(' + ')+' = ':''}${formas(n.best)}`,ctx,` data-cmb="${n.id}"`)},
  edge:(n,x)=>`<span class="et">salto ${n.kids[x].n.via}</span>`,
  locked(n){const p=RV.parentOf(n.id);return p&&p.state==='gen'?LOCK:''},
  toCombine(n){n.state='sum';n.added=[];
    return n.kids.length>1?'Todas las ramas están resueltas. <b>Suma</b> las formas: arrastra el resultado de cada rama a la casilla de suma.':'La rama está resuelta (desde aquí solo se puede saltar 1): arrastra su resultado a la casilla de suma.'},
  splitBar:()=>[RV.tip('Resuelve las ramas pendientes')],
  bar(n,root){
    if(n.state==='gen')return[RV.tip('Falta el otro salto: arrastra la rana al otro escalón')];
    if(n.state==='sum')return[RV.tip('Arrastra el resultado de cada rama a la casilla de suma')];
    return[RV.tip('Arrastra la rana al escalón +1 o al +2'),!root&&RV.B('rec','Resolver recursivamente')]},
  act(n,a){if(a==='rec'){n.how='rec';n.best=F(n.k);n.state='done';
    RV.msg(`Llamada recursiva: con ${esc(n.k)} hay ${formas(n.best)}.`);RV.afterDone(n);return true}},
  onDrag(n,{el,target,moved}){
    if(el.dataset.r!=null)return n.state==='sum'?add(n,+el.dataset.r,target,moved):null;
    if(n.state!=='raw'&&n.state!=='gen')return null;
    if(!target||!target.dataset.z){RV.msg('Arrastra la rana hasta el escalón +1 o hasta el +2.');return null}
    return decide(n,+target.dataset.z)},
  selMsg:n=>({raw:'Escalera seleccionada. Arrastra la rana a su primer salto, o resuélvela recursivamente.',gen:'Falta considerar el otro salto.',split:'Resuelve sus ramas; con todas resueltas, se suman.',sum:'Suma las formas de las ramas.',done:'Esta escalera ya está resuelta.'})[n.state]
});
}
