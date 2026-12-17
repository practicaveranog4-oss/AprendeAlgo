// Mochila 0/1 (programación dinámica), inspirada en la imagen clásica: una mochila de 15 kg y cinco libros.
// · Decisión que genera las ramas: el libro que toca se arrastra a la mochila (va) o al basurero (se descarta);
//   cada decisión crea una rama, con el libro sobre la flecha. Si no cabe, solo se puede descartar.
// · Caso base: no quedan libros o la mochila no tiene capacidad → $0.
// · Combina: primero se SUMA el libro a la rama en que va (se arrastra desde la flecha) y después se ESCOGE la de mayor valor.
{
const {esc}=RV,S=()=>RV.st;
const IT=()=>S().items;
const COL=[['#b5ff84','#7fff2a'],['#99eaff','#55ddff'],['#cccccc','#888888'],['#ffc499','#ff9955'],['#ffcc00','#f4a700'],['#e9b3ff','#c86bff']];
const bk=i=>`$${IT()[i].v} · ${IT()[i].w} kg`;
const LOCK='Antes de seguir, completa este nivel: falta considerar otra decisión sobre este libro.';

function bookSvg(b,s,cross=false){const it=IT()[b],[f,sp]=COL[b%COL.length],w=Math.round(s*.74),h=s,F='font-family="Geist,system-ui,sans-serif"';
  return`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><rect width="${w}" height="${h*.93}" fill="${f}"/><rect width="${w*.17}" height="${h*.93}" fill="${sp}"/><rect x="${w*.17}" y="${h*.93}" width="${w*.83}" height="${h*.07}" fill="#eee"/>`
    +`<text x="${w*.58}" y="${h*.42}" text-anchor="middle" ${F} font-weight="700" font-size="${(s*.22).toFixed(1)}" fill="#111">$${it.v}</text><text x="${w*.58}" y="${h*.7}" text-anchor="middle" ${F} font-size="${(s*.18).toFixed(1)}" fill="#111">${it.w}kg</text>`
    +(cross?`<path d="M3 3L${w-3} ${h-3}M${w-3} 3L3 ${h-3}" stroke="#d40000" stroke-width="3" stroke-linecap="round"/>`:'')+`</svg>`}
const TRASH='<svg width="44" height="48" viewBox="0 0 44 48" aria-hidden="true"><rect x="6" y="12" width="32" height="34" rx="4" fill="#9aa0a6"/><rect x="2" y="6" width="40" height="7" rx="3" fill="#6b7177"/><rect x="16" y="1" width="12" height="6" rx="2" fill="#6b7177"/><path d="M15 19v21M22 19v21M29 19v21" stroke="#6b7177" stroke-width="2.5" stroke-linecap="round"/></svg>';
const packSvg=(c,s)=>`<svg width="${Math.round(s*.8)}" height="${s}" viewBox="0 0 80 100" aria-hidden="true"><path d="M30 15a10 10 0 0 1 20 0" fill="none" stroke="#d40000" stroke-width="5"/><rect x="1" y="54" width="12" height="34" rx="5" fill="#d40000"/><rect x="67" y="54" width="12" height="34" rx="5" fill="#d40000"/><rect x="8" y="14" width="64" height="85" rx="7" fill="#ffcc00"/><path d="M12 15h56v26c0 7-56 7-56 0z" fill="#f4a700"/><rect x="20" y="14" width="6" height="40" rx="2" fill="#d40000"/><rect x="54" y="14" width="6" height="40" rx="2" fill="#d40000"/><path d="M26 66h28v12c0 5-28 5-28 0z" fill="#f4a700"/><rect x="14" y="44" width="52" height="21" rx="5" fill="#fff" stroke="#111" stroke-opacity=".25"/><text x="40" y="59.5" text-anchor="middle" font-family="Geist,system-ui,sans-serif" font-weight="700" font-size="15" fill="#111">${c} kg</text></svg>`;

function mk(c,i,via=null){if(i>=IT().length||c===0)return RV.mk({c,i,via,state:'done',base:true,best:{val:0,items:[]}});return RV.mk({c,i,via,state:'raw'})}
const opts=n=>(IT()[n.i].w<=n.c?['in','out']:['out']);
const used=n=>(n.kids||[]).map(k=>k.n.via.t);
const missing=n=>opts(n).filter(t=>!used(n).includes(t));
function dp(c,i,memo={}){const key=c+','+i;if(i>=IT().length||c===0)return{val:0,items:[]};if(memo[key])return memo[key];
  const it=IT()[i],out=dp(c,i+1,memo);let b=out;
  if(it.w<=c){const r=dp(c-it.w,i+1,memo);if(r.val+it.v>b.val)b={val:r.val+it.v,items:[i,...r.items]}}return memo[key]=b}

const sol=(items,val,s=30)=>`<span class="kitems">${items.length?items.map(b=>bookSvg(b,s)).join(''):'<span class="nope">∅</span>'}</span><b class="kval">$${val}</b>`;
const solBox=(n,body,ctx,attr='')=>`<div class="arr"${attr}><span class="fx sol${ctx&&ctx.pick?' pk':''}${ctx&&ctx.win?' win':''}"${ctx&&ctx.pick?` data-drag data-k="${ctx.x}" data-p="${ctx.pick}"`:''} title="${ctx&&ctx.pick?'Escoger esta solución':'Solución'}">${body}</span></div>`;
const res=(n,ctx)=>solBox(n,sol(n.best.items,n.best.val),ctx);
const total=k=>k.n.best.val+(k.n.via.t==='in'?IT()[k.n.via.i].v:0);

function decide(n,b,t){const p=RV.parentOf(n.id);
  if(p&&p.state==='gen')return RV.err(LOCK);
  if(n.state!=='raw'&&n.state!=='gen')return RV.err('Las decisiones de esta mochila ya están completas.');
  const it=IT()[n.i];
  if(b!==n.i)return RV.err(`Se decide sobre los libros en orden: en esta mochila toca decidir el libro de ${bk(n.i)}.`);
  if(t==='in'&&it.w>n.c)return RV.err(`El libro pesa ${it.w} kg y en la mochila quedan ${n.c} kg: no cabe. Solo se puede descartar.`);
  if(used(n).includes(t))return RV.err(`Ya existe la rama en que el libro ${t==='in'?'va en la mochila':'se descarta'}.`);
  n.kids=n.kids||[];n.kids.push({n:mk(t==='in'?n.c-it.w:n.c,n.i+1,{t,i:n.i})});n.kids.sort((a,b)=>a.n.via.t==='in'?-1:1);
  const done=!missing(n).length;n.state=done?'split':'gen';
  const m=t==='in'?`✓ Si el libro va, se ganan $${it.v} y quedan ${n.c} − ${it.w} = ${n.c-it.w} kg para los libros que siguen: nueva rama.`:`✓ Si el libro se descarta, la mochila sigue con ${n.c} kg para los libros que siguen: nueva rama.`;
  return RV.msg(done?m+' Nivel completo. '+(n.kids.some(k=>k.n.state!=='done')?'Toca una rama para resolverla.':RV.toCombine(n)):m+' ¿Qué otra decisión se puede tomar con este libro? Hay que considerarlas todas antes de bajar al siguiente nivel.')}

const kIn=n=>n.kids.findIndex(k=>k.n.via.t==='in');
// Combinar, paso 1: agregar el libro a la rama en que va (así esa rama cuenta su valor)
function addBook(n,b,target){const k=n.kids[kIn(n)].n;
  if(b!==k.via.i)return RV.err(`Ese no es el libro de esta decisión. En esta rama va el libro de ${bk(k.via.i)}.`);
  if(target&&!target.classList.contains('slot')){RV.msg('Suelta el libro en el espacio punteado de la rama en que va.');return null}
  n.state='pick';
  return RV.msg(`✓ Con el libro: $${k.best.val} + $${IT()[b].v} = $${k.best.val+IT()[b].v}. Ahora sí se pueden comparar: <b>¿cuál opción escogerías?</b> Arrástrala al nodo de la solución (o tócala).`)}
// Combinar, paso 2: escoger la opción de mayor valor
function pick(n,x){
  if(n.state==='add')return RV.err(`Antes de comparar, agrégale el libro a la rama en que va: arrástralo desde la flecha al espacio punteado. Sin él, esa rama no cuenta los $${IT()[n.i].v} del libro.`);
  if(n.state!=='pick')return null;const k=n.kids[x],m=Math.max(...n.kids.map(total)),v=total(k);
  if(v<m)return RV.err(`Esa opción da $${v}, pero hay otra que da $${m}. Buscamos el mayor valor.`);
  n.pick=x;n.best=k.n.via.t==='in'?{val:v,items:[n.i,...k.n.best.items]}:{val:v,items:[...k.n.best.items]};n.state='done';n.comb=true;
  const t=k.n.via.t==='in'?`Lo mejor es llevar el libro de ${bk(n.i)}: $${n.best.val}.`:`Lo mejor es descartar el libro de ${bk(n.i)}: la solución es la misma de esa rama, $${n.best.val}.`;
  if(n===S().root)RV.msg('¡Listo! '+t);else{RV.msg('✓ '+t);RV.afterDone(n)}return true}
// Las opciones: sin el libro, y con el libro (primero con el espacio para agregarlo; después, ya sumado)
function cands(n,pk){const v=IT()[n.i].v;
  return`<div class="cand cc" data-cmb="${n.id}">${n.kids.map((k,x)=>{const a=pk?` data-drag data-k="${x}" data-p="${n.id}"`:'',c=`br${pk?' pk':''}${n.comb&&x===n.pick?' win':''}`;
    if(k.n.via.t==='out')return`<span class="${c}"${a} title="Sin el libro">${sol(k.n.best.items,k.n.best.val)}</span>`;
    if(n.state==='add')return`<span class="${c}"${a} title="Con el libro">${sol(k.n.best.items,k.n.best.val)}<b class="pl">+</b><span class="slot sq" data-drop data-p="${n.id}" title="Arrastra aquí el libro"></span></span>`;
    return`<span class="${c}"${a} title="Con el libro">${sol([n.i,...k.n.best.items],k.n.best.val+v)}</span>`}).join('')}</div>`}
const pend=n=>`<div class="arr"><span class="fx sol pend" data-drop data-p="${n.id}" title="Arrastra o toca la opción que escogerías"><span class="q">?</span></span></div>`;

RV.def('mochila',{name:'Mochila (PD)',title:'Mochila interactiva',h1:'La mochila',sample:'15; 4/12, 2/2, 2/1, 1/1, 10/4',label:'Capacidad y libros (valor/peso), por ejemplo 15; 4/12, 2/2, 2/1, 1/1, 10/4',
  intro:'<p><b>Entrada:</b> una mochila que aguanta C kg y n libros, cada uno con su valor y su peso.</p><p><b>Salida:</b> los libros que conviene llevar: los de mayor valor total sin pasarse de la capacidad.</p><p><b>Idea (programación dinámica):</b> se decide sobre los libros en orden: el primero va en la mochila o se descarta. Cada decisión deja una mochila (quizás con menos capacidad) y menos libros por decidir: esos son los subproblemas. Se resuelven y se combinan para obtener la respuesta.</p>',
  desc:'En cada nodo, arrastra el libro que toca a la mochila (va) o al basurero (se descarta): cada decisión crea una rama, con el libro sobre la flecha. Completa las dos decisiones antes de bajar al siguiente nivel. Para combinar, primero agrégale el libro a la rama en que va y después escoge la opción de mayor valor.',
  lesson:{pasos:[
    ['Decisión','Se piensa en <b>un solo libro</b>, el que toca: o <b>va</b> en la mochila o se <b>descarta</b>. <b>Se descarta:</b> queda la misma mochila con los libros que siguen. <b>Va:</b> queda una mochila con <b>C − peso</b> kg y los libros que siguen. Si el libro no cabe, solo se puede descartar.'],
    ['Resolver','Cada decisión deja el mismo problema, con un libro menos: se resuelve con una <b>llamada recursiva</b>.'],
    ['Combinar','Primero se <b>suma</b> el valor del libro a la rama en que va (esa rama todavía no lo cuenta). Después se comparan las dos opciones y se <b>escoge</b> la de mayor valor.'],
    ['Caso base','Si no quedan libros, o la mochila no tiene capacidad, el valor es <b>$0</b>.']],
    extra:'<p><b>Función de recurrencia</b> (V(c, i): mejor valor con capacidad c usando los libros desde el i):</p><p class="rec">V(c, n+1) = 0<br>V(c, i) = máx( V(c, i+1) , V(c − wᵢ, i+1) + vᵢ )   si wᵢ ≤ c<br>V(c, i) = V(c, i+1)   si wᵢ &gt; c</p><p>El <b>+ vᵢ</b> es el paso que más se olvida: la rama en que el libro va resuelve el resto de la mochila, pero no cuenta el libro.</p>'},
  doneRoot:'Mochila resuelta',doneSub:'Subproblema resuelto',dropTip:'Suelta el libro en la mochila (va) o en el basurero (se descarta).',
  parse(s){const p=s.split(/[;|]/);if(p.length!==2)return'Escribe la capacidad y los libros separados por punto y coma, por ejemplo 15; 4/12, 2/2, 10/4.';
    const c=Number(p[0].replace(/kg/i,'').trim()),its=p[1].split(/[,\s]+/).filter(Boolean).map(x=>x.replace(/[$kg]/gi,'').split('/').map(Number));
    if(!Number.isInteger(c)||c<1||c>30)return'La capacidad debe ser un entero entre 1 y 30.';
    if(!its.length||its.length>6||its.some(a=>a.length!==2||a.some(x=>!Number.isInteger(x)||x<1||x>99)))return'Escribe de 1 a 6 libros como valor/peso, con enteros entre 1 y 99.';
    return{c,items:its.map(([v,w])=>({v,w}))}},
  random(){const P=['15; 4/12, 2/2, 2/1, 1/1, 10/4','10; 6/5, 5/4, 4/3, 3/2','8; 5/4, 4/3, 3/2, 2/1','7; 10/5, 7/4, 4/3, 3/1'];return P[Math.floor(Math.random()*P.length)]},
  fresh(v){const st=RV.newState();st.items=v.items;st.root=mk(v.c,0);st.sel=st.root.id;
    st.msg=`Mochila de ${v.c} kg. Primero se decide el libro de ${bk(0)}: <b>arrástralo</b> a la mochila (va) o al basurero (se descarta).`},
  top(n,live,ctx){const p=RV.parentOf(n.id),drop=live&&(n.state==='raw'||n.state==='gen')&&!(p&&p.state==='gen'),N=IT().length;
    const dz=z=>drop?` data-drop data-z="${z}" data-p="${n.id}"`:'',rest=Array.from({length:N-n.i},(_,k)=>n.i+k);
    // como en la imagen: la mochila al centro y los libros por decidir alrededor (el que toca, más grande)
    const POS=[[10,12,-16],[212,14,18],[2,106,-8],[224,96,14],[54,168,9],[152,172,-9]];
    let h=`<div class="arr" data-top="${n.id}"${n.kids?` data-src="${n.id}"`:''}><div class="kn"><div class="kscene">`
      +`<span class="kpack${drop?' dz':''}"${dz('in')} title="Mochila: quedan ${n.c} kg">${packSvg(n.c,112)}</span>`
      +rest.map((b,k)=>{const[x,y,r]=POS[k%POS.length];return`<span class="kb${k?'':' cur'}"${drop?` data-drag data-b="${b}" data-p="${n.id}"`:''} style="left:${x}px;top:${y}px;transform:rotate(${r}deg)" title="${k?'Libro por decidir':'Libro que toca decidir'}: ${bk(b)}">${bookSvg(b,k?46:60)}</span>`}).join('')
      +(drop?`<span class="ktrash dz"${dz('out')} title="Basurero: descartar el libro">${TRASH}<small>descartar</small></span>`:'')
      +(rest.length?'':'<small class="kno">sin libros</small>')+`</div></div></div>`;
    if(n.how==='rec')h+=RV.dn('recursivo')+res(n,ctx);
    return h},
  baseSol:(n,live,ctx)=>RV.dn('caso base')+res(n,ctx),
  kid(n,x){return n.comb&&x===n.pick?{ctx:{win:true}}:{}},
  bottom(n,live,ctx){
    if(n.state==='add')return cands(n,live)+pend(n)+RV.cap('primero agrega el libro a la rama en que va');
    if(n.state==='pick')return cands(n,live)+pend(n)+RV.cap('solución: arrastra aquí la opción que escogerías');
    return n.comb?cands(n,false)+solBox(n,sol(n.best.items,n.best.val),ctx):''},
  edge:(n,x)=>{const v=n.kids[x].n.via,dr=n.state==='add'&&v.t==='in';return`<span${dr?` data-drag data-b="${v.i}" data-p="${n.id}"`:''} title="${v.t==='in'?'El libro va':'El libro se descarta'}">${bookSvg(v.i,40,v.t==='out')}</span>`},
  locked(n){const p=RV.parentOf(n.id);return p&&p.state==='gen'?LOCK:''},
  toCombine(n){
    if(kIn(n)>=0){n.state='add';return'Todas las ramas están resueltas. Antes de comparar, <b>agrégale el libro</b> a la rama en que va: arrástralo desde la flecha al espacio punteado.'}
    n.state='pick';return'La rama está resuelta. Como el libro no cabía, hay una sola opción: arrástrala al nodo de la solución (o tócala).'},
  splitBar:()=>[RV.tip('Resuelve las ramas pendientes')],
  bar(n,root){if(n.state==='add')return[RV.tip('Arrastra el libro desde la flecha al espacio punteado')];
    if(n.state==='pick')return[RV.tip('¿Cuál opción escogerías? Arrástrala al nodo de la solución')];
    return n.state==='gen'?[RV.tip('Considera las dos decisiones: va o se descarta')]:[RV.tip('Arrastra el libro a la mochila o al basurero'),!root&&RV.B('rec','Resolver recursivamente')]},
  act(n,a){if(a==='rec'){n.how='rec';n.best=dp(n.c,n.i);n.state='done';
    RV.msg(`Llamada recursiva: con ${n.c} kg y los libros que quedan, lo mejor vale $${n.best.val}.`);RV.afterDone(n);return true}},
  onDrag(n,{el,target,moved}){
    if(el.dataset.k!=null){if(n.state==='pick'&&moved&&!target){RV.msg('Suelta la opción en el nodo de la solución (el recuadro con ?).');return null}return pick(n,+el.dataset.k)}
    const b=+el.dataset.b;if(isNaN(b))return null;
    if(n.state==='add'){if(moved&&!target){RV.msg('Suelta el libro en el espacio punteado.');return null}return addBook(n,b,target)}
    if(!target){RV.msg('Arrastra el libro hasta la mochila (va) o hasta el basurero (se descarta).');return null}
    return decide(n,b,target.dataset.z)},
  selMsg:n=>({raw:'Mochila seleccionada. Arrastra el libro que toca a la mochila o al basurero, o resuélvela recursivamente.',gen:'Falta otra decisión sobre este libro.',split:'Resuelve sus ramas; con todas resueltas, se combinan.',add:'Agrégale el libro a la rama en que va.',pick:'Escoge la opción de mayor valor.',done:'Esta mochila ya está resuelta.'})[n.state]
});
}

