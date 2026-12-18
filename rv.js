// Núcleo común de los visualizadores de recursión: árbol con flechas, animación,
// arrastre, gesto de corte, barra de acciones, deshacer y entrada.
// Traído de AprendeAlgo: lección de cada problema, modo claro/oscuro y progreso guardado.
// Cada problema es un módulo corto (problemas/*.js) que se registra con RV.def(clave, {...}).
(()=>{
const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const VER=5,KEY='recursion-interactiva-v1',THEME='recursion-tema',ZKEY='recursion-zoom',RM=matchMedia('(prefers-reduced-motion:reduce)');
let A,st,hist=[],shake=false,drag=null,cut=null,noClick=false,onSave=null,onDone=null;
// Zoom del árbol (CSS zoom sobre #tree): las medidas de pantalla se dividen por Z para pasarlas a coordenadas del árbol
const ZOOMS=[.15,.2,.25,.3,.4,.5,.6,.7,.8,.9,1,1.1,1.25,1.5],ZMIN=.15,ZMAX=1.5;let Z=1;try{const z=+localStorage.getItem(ZKEY);if(z>=ZMIN&&z<=ZMAX)Z=z}catch(_){}
const SCI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/></svg>';

// ---- modelo: nodos con kids = [{n:nodo} | {it:elemento, c:clase}] ----
function find(id,n=st.root){if(!n)return null;if(n.id===id)return n;if(n.kids)for(const k of n.kids)if(k.n){const r=find(id,k.n);if(r)return r}return null}
function parentOf(id,n=st.root){if(!n||!n.kids)return null;for(const k of n.kids)if(k.n){if(k.n.id===id)return n;const r=parentOf(id,k.n);if(r)return r}return null}
const ready=n=>!!n.kids&&n.kids.every(k=>!k.n||k.n.state==='done');
const save=()=>{hist.push(JSON.stringify(st));if(hist.length>80)hist.shift()};

// ---- piezas de HTML ----
const cell=(it,c='',live=true,x='')=>live&&it.k!=null?`<span class="c ${c}" data-k="${it.k}"${x}>${esc(it.v)}</span>`:`<span class="c ${c}">${esc(it.v)}</span>`;
function row(items,o={}){const{live=false,c='',cattr=null,attr=''}=o;
  return`<div class="arr"${attr}>${items.length?items.map((it,k)=>{const cl=typeof c==='function'?c(k,it):c;
    return live?cell(it,cl,true,` data-x="${k}"`+(cattr?cattr(k,it):'')):cell(it,cl,false)}).join(''):'<span class="c e">∅</span>'}</div>`}
const srow=(vals,c='',attr='')=>row(vals.map(v=>({v})),{c,attr});
const dn=t=>`<div class="dn"><b>↓</b><em>${t}</em></div>`;
const cap=t=>`<div class="dn"><em>${t}</em></div>`;
const ptr=(len,f)=>`<div class="arr ptr">${Array.from({length:len},(_,k)=>`<span>${f(k)||''}</span>`).join('')}</div>`;
const B=(a,t,c='',d=false)=>`<button type="button" data-a="${a}" class="${c}"${d?' disabled':''}>${t}</button>`;
const tip=t=>`<span class="done">${t}</span>`;
const list=a=>'['+a.map(x=>esc(x.v??x)).join(', ')+']';
const span=(c,v)=>`<span class="${c}">${esc(v)}</span>`;

function nodeH(n,live=true,ctx=null){
  let h=`<div class="nd s-${n.state}${n.id===st.sel?' sel':''}" data-n="${n.id}">`+A.top(n,live,ctx);
  if(n.base)h+=A.baseSol?A.baseSol(n,live,ctx):cap('caso base');
  if(n.kids){
    h+=`<div class="kids">${n.kids.map((k,x)=>{const o=Object.assign({live:live&&!n.comb},A.kid?A.kid(n,x,live):{});
      return`<div class="kw${k.n?'':' leaf'}${o.cls?' '+o.cls:''}" data-kw="${n.id}-${x}"${o.attrs||''}>${k.n?nodeH(k.n,o.live,o.ctx||null):(A.leaf?A.leaf(k,o.live):cell(k.it,k.c||'ok',o.live))+(k.c==='pv'?'':cap('caso base'))}</div>`}).join('')}</div>`;
    h+=A.bottom?A.bottom(n,live,ctx):''}
  return h+'</div>'}

function draw(){const tr=$('tree'),sv=$('lines');if(!tr||!sv||!st)return;const R=tr.getBoundingClientRect();
  sv.setAttribute('width',tr.offsetWidth);sv.setAttribute('height',tr.offsetHeight);
  const q=x=>tr.querySelector(x),pt=(el,b)=>{const r=(el.matches('[data-cut]')&&el.querySelector('.c,.chip,.lst')||el).getBoundingClientRect(),w=el.getBoundingClientRect();return[(w.left+w.width/2-R.left)/Z,((b?r.bottom:r.top)-R.top)/Z]};
  let d='',lb='';const ln=(a,b)=>{if(!a||!b)return null;const[x1,y1]=pt(a,1),[x2,y2]=pt(b,0),m=(y1+y2)/2;d+=`<path d="M${x1} ${y1+3}C${x1} ${m},${x2} ${m},${x2} ${y2-4}" marker-end="url(#ah)"/>`;return[(x1+x2)/2,m]};
  tr.querySelectorAll('[data-src]').forEach(s=>{const id=s.dataset.src,n=find(id);if(!n||!n.kids)return;const c=q(`[data-cmb="${id}"]`);
    n.kids.forEach((_,x)=>{const w=q(`[data-kw="${id}-${x}"]`),p=ln(s,w),e=p&&A.edge&&A.edge(n,x);if(e)lb+=`<div class="elab" style="left:${p[0]}px;top:${p[1]}px">${e}</div>`;if(c)ln(w,c)})});
  const el=$('elab');if(el)el.innerHTML=lb;
  sv.innerHTML=`<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs><g fill="none" stroke="currentColor" stroke-width="1.6">${d}</g>`}

// Para combinar no se eligen alternativas: cada problema define su operación (A.toCombine y su estado propio).
// Un problema puede, en cambio, combinar en el mismo estado split (A.splitBar y A.readyMsg), como monedas.
function barH(){const n=find(st.sel);if(!n)return'';const root=n===st.root;let b=[];
  if(n.state==='done'){b.push(tip(`${root?A.doneRoot:A.doneSub} ✓`));if(parentOf(n.id))b.push(B('up','Ir al padre'))}
  else if(n.state==='split'&&A.splitBar)b=A.splitBar(n,ready(n)).filter(Boolean);
  else if(n.state==='split'&&!ready(n))b.push(tip(A.splitTip?A.splitTip(n):'Resuelve primero los hijos pendientes'));
  else b=A.bar(n,root).filter(Boolean);
  b.push(B('undo','Deshacer','',!hist.length));return b.join('')}

function render(){
  const before={};document.querySelectorAll('[data-k]').forEach(e=>before[e.dataset.k]=e.getBoundingClientRect());
  $('tree').innerHTML='<svg id="lines" aria-hidden="true"></svg><div id="elab"></div>'+nodeH(st.root);draw();
  $('bar').innerHTML=barH();$('tray').innerHTML=A.tray?A.tray():'';$('tray').hidden=!A.tray;$('msg').innerHTML=st.msg;$('msg').classList.toggle('bad',st.msg.startsWith('✗'));
  if(!RM.matches)document.querySelectorAll('[data-k]').forEach(e=>{const r0=before[e.dataset.k];if(!r0)return;const r=e.getBoundingClientRect(),dx=(r0.left-r.left)/Z,dy=(r0.top-r.top)/Z;
    if(Math.abs(dx)+Math.abs(dy)>1)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'})});
  if(shake){shake=false;document.querySelector('.nd.sel')?.classList.add('sh')}
  onSave?.()}

// fn devuelve true (cambio con deshacer), false (error) o null (sin cambio que deshacer)
function attempt(fn){const was=st.root&&st.root.state==='done';save();if(fn()!==true)hist.pop();render();
  if(!was&&st.root&&st.root.state==='done')onDone?.()}  // la raíz se acaba de resolver: felicitaciones
function act(a){const n=find(st.sel);if(!n)return;
  if(a==='undo'){if(hist.length){st=JSON.parse(hist.pop());render()}return}
  if(a==='up'){st.sel=parentOf(n.id).id;render();return}
  attempt(()=>A.act(n,a))}
function afterDone(n){const par=parentOf(n.id);if(!par)return;
  if(par.kids.some(k=>k.n&&k.n.state!=='done'))st.msg+=' Toca otro subproblema pendiente para resolverlo.';
  else{st.sel=par.id;st.msg+=' '+(A.toCombine?A.toCombine(par):A.readyMsg||'Todos los subproblemas están resueltos: hay que combinar.')}}

// ---- concatenar a mano (Quicksort, Aplanar): se arrastran al resultado, en orden, los resultados de los hijos ----
// El módulo define piece(k) (los elementos que aporta el hijo k), catErr(n,x) y catDone(n).
const catSkip=n=>{while(n.cat<n.kids.length&&!A.piece(n.kids[n.cat]).length)n.cat++};
const cat={
  start(n){n.state='cat';n.cat=0;n.out=[];catSkip(n)},
  // los hijos ya concatenados se atenúan; el resto se puede arrastrar (la fila final del hijo, o la hoja completa)
  kid(n,x){if(n.state!=='cat')return{};if(x<n.cat)return{cls:'taken',live:false};
    const k=n.kids[x],a=` data-drag data-p="${n.id}" data-piece="${x}"`;
    return A.piece(k).length?(k.n?{ctx:{piece:a}}:{attrs:a}):{}},
  row(n){const tot=n.kids.reduce((s,k)=>s+A.piece(k).length,0),rest=tot-n.out.length;
    return`<div class="arr" data-cmb="${n.id}" data-drop data-p="${n.id}">${n.out.map(it=>cell(it,'ok')).join('')}${Array.from({length:rest},(_,k)=>`<span class="c e${k===0?' nx':''}"></span>`).join('')}</div>`+cap('concatenando')},
  take(n,{el,target,moved}){
    if(moved&&!target){st.msg='Suelta la pieza sobre la fila del resultado (concatenando).';return null}
    const x=+el.dataset.piece;if(x!==n.cat)return RV.err(A.catErr(n,x));
    const p=A.piece(n.kids[x]);n.out.push(...p);n.cat++;catSkip(n);
    if(n.cat<n.kids.length)return RV.msg(`✓ ${list(p)} pasa al resultado. Arrastra la siguiente pieza.`);
    n.state='done';n.comb=true;delete n.cat;const r=A.catDone(n);delete n.out;return r}};

// ---- arrastre y gesto de corte ----
function under(e){drag.c.style.pointerEvents='none';const t=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop]');drag.c.style.pointerEvents='';
  return t&&t!==drag.c&&(!drag.n||t.dataset.p===drag.n.id)?t:null}
function place(){const d=drag,f=d.fixed?0:1,k=d.fixed?1:Z;d.c.style.transform=`translate(${(d.cx-d.x+f*(d.sg.scrollLeft-d.sl))/k}px,${(d.cy-d.y+f*(scrollY-d.sy))/k}px)`}
function edge(){if(!drag)return;const d=drag,m=48,v=12;let ch=false;
  if(d.cx<m){d.sg.scrollLeft-=v;ch=true}else if(d.cx>innerWidth-m){d.sg.scrollLeft+=v;ch=true}
  if(d.cy<m){scrollBy(0,-v);ch=true}else if(d.cy>innerHeight-90){scrollBy(0,v);ch=true}
  if(ch)place();requestAnimationFrame(edge)}
function cutPos(r,x){const cs=[...r.children].filter(c=>c.matches('.c,.chip'));let cell=null,gap=0;
  cs.forEach((c,k)=>{const b=c.getBoundingClientRect();if(x>=b.left+b.width*.2&&x<=b.right-b.width*.2)cell=k;if(b.left+b.width/2<x)gap=k+1});
  return{cell,gap,len:cs.length,x,r}}
// ¿El trazo cruzó alguna fila cortable? Vale empezar arriba de la fila y terminar abajo (o al revés).
function hitCut(c){const ya=Math.min(c.y0,c.y),yb=Math.max(c.y0,c.y);if(yb-ya<22||yb-ya<Math.abs(c.x-c.x0)*.8)return null;
  for(const r of document.querySelectorAll('[data-cut]')){const n=find(r.dataset.cut);if(!n)continue;
    const f=r.querySelector('.c,.chip,.lst');if(!f)continue;const b=r.getBoundingClientRect(),cb=f.getBoundingClientRect(),mid=(cb.top+cb.bottom)/2;
    const cross=ya<=mid&&yb>=mid,inside=r===c.z;if(!cross&&!inside)continue;
    const x=cross?c.x0+(c.x-c.x0)*(mid-c.y0)/(c.y-c.y0):(c.x0+c.x)/2;
    if(x>=b.left-12&&x<=b.right+12)return{r,n,x}}
  return null}
function cutLine(){const c=cut,dx=c.x-c.x0,dy=c.y-c.y0,a=Math.atan2(dy,dx);Object.assign(c.l.style,{left:c.x0+'px',top:c.y0+'px',width:Math.hypot(dx,dy)+'px',transform:`rotate(${a}rad)`});
  Object.assign(c.s.style,{left:c.x+'px',top:c.y+'px',transform:`translate(-50%,-50%) rotate(${a}rad)`})}

document.addEventListener('pointerdown',e=>{if(e.button>0||drag||cut)return;
  const d=e.target.closest('[data-drag]');
  if(d){const pal=d.dataset.p==='*',n=pal?null:find(d.dataset.p);if(!pal&&!n)return;e.preventDefault();try{d.setPointerCapture(e.pointerId)}catch(_){}
    const sg=document.querySelector('.stage');drag={c:d,n,sg,fixed:pal,x:e.clientX,y:e.clientY,cx:e.clientX,cy:e.clientY,sl:sg.scrollLeft,sy:scrollY,moved:false};
    d.classList.add('drg');requestAnimationFrame(edge);return}
  if(e.target.closest('button,input,a,select,summary,#lesson,dialog,.zoom'))return;
  const z=e.target.closest('[data-cut]');
  if(z||e.pointerType==='mouse'){if(z){e.preventDefault();try{z.setPointerCapture(e.pointerId)}catch(_){}}
    cut={z,l:null,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY}}});

document.addEventListener('pointermove',e=>{
  if(drag){if(Math.abs(e.clientX-drag.x)+Math.abs(e.clientY-drag.y)>6)drag.moved=true;drag.cx=e.clientX;drag.cy=e.clientY;place();
    const t=under(e);document.querySelectorAll('.ov').forEach(x=>x!==t&&x.classList.remove('ov'));t?.classList.add('ov')}
  else if(cut){cut.x=e.clientX;cut.y=e.clientY;
    if(!cut.l&&Math.abs(cut.y-cut.y0)>8){cut.l=document.createElement('div');cut.l.className='cutl';cut.s=document.createElement('div');cut.s.className='sci';cut.s.innerHTML=SCI;document.body.append(cut.l,cut.s)}
    if(cut.l)cutLine()}});
document.addEventListener('pointerup',e=>{
  if(drag){const d=drag,t=d.moved?under(e):null;drag=null;if(d.moved){noClick=true;setTimeout(()=>noClick=false,400)}
    // una pieza de la bandeja (data-p="*") se aplica al nodo donde se suelta, o al seleccionado si solo se toca
    const n=d.n||(t?find(t.dataset.p):d.moved?null:find(st.sel));
    if(!n){st.msg=A.dropTip||'Suelta la pieza sobre un nodo.';render();return}
    st.sel=n.id;attempt(()=>A.onDrag(n,{el:d.c,target:t,moved:d.moved}))}
  else if(cut){const c=cut;cut=null;if(c.l){c.l.remove();c.s.remove();noClick=true;setTimeout(()=>noClick=false,400)}const h=hitCut(c);
    if(h){st.sel=h.n.id;attempt(()=>A.cut(h.n,cutPos(h.r,h.x)))}
    else if(c.z&&Math.abs(c.y-c.y0)<22){const n=find(c.z.dataset.cut);if(n){st.sel=n.id;st.msg=A.cutTip(n);render()}}}});
document.addEventListener('pointercancel',()=>{if(cut){cut.l?.remove();cut.s?.remove();cut=null}if(drag){drag=null;render()}});
document.addEventListener('click',e=>{
  const th=e.target.closest('[data-theme-set]');if(th){setTheme(th.dataset.themeSet);return}
  const zb=e.target.closest('[data-zoom]');if(zb){zb.dataset.zoom==='fit'?fitZoom():setZoom(zb.dataset.zoom>0?ZOOMS.find(v=>v>Z+.001)||ZMAX:[...ZOOMS].reverse().find(v=>v<Z-.001)||ZMIN);return}
  const b=e.target.closest('button[data-a]');if(b){act(b.dataset.a);return}
  if(noClick){noClick=false;return}
  if(e.target.closest('[data-drag],[data-cut]'))return;
  const nd=e.target.closest('.nd');if(!nd)return;const n=find(nd.dataset.n);if(!n||st.sel===n.id)return;
  const why=A.locked&&A.locked(n);if(why){shake=true;st.msg='✗ '+why;render();return}
  st.sel=n.id;st.msg=A.selMsg(n)||'';render()});

function parseNums(s){const v=s.split(/[\s,;\[\]]+/).filter(Boolean).map(Number);
  if(v.some(x=>!isFinite(x)))return'Usa solo números separados por coma.';
  if(v.length<2||v.length>16)return'Ingresa entre 2 y 16 números.';return v}
const randNums=(n=8)=>Array.from({length:n},()=>1+Math.floor(Math.random()*99)).join(', ');

// ---- modo claro / oscuro (como en AprendeAlgo: se guarda en el navegador) ----
function setTheme(t){const h=document.documentElement;h.classList.add('notr');h.dataset.theme=t;
  requestAnimationFrame(()=>requestAnimationFrame(()=>h.classList.remove('notr')));try{localStorage.setItem(THEME,t)}catch(_){}
  document.querySelectorAll('[data-theme-set]').forEach(b=>b.classList.toggle('on',b.dataset.themeSet===t));requestAnimationFrame(draw)}

// ---- zoom del árbol: botones − y + (los árboles de PD crecen mucho) ----
function setZoom(z){Z=z;try{localStorage.setItem(ZKEY,z)}catch(_){}const tr=$('tree');if(tr)tr.style.zoom=z;
  $('zval').textContent=Math.round(z*100)+'%';
  document.querySelectorAll('[data-zoom="-1"]').forEach(b=>b.disabled=z<=ZMIN+.001);document.querySelectorAll('[data-zoom="1"]').forEach(b=>b.disabled=z>=ZMAX-.001);draw()}
// Panel del zoom: se arrastra desde ⠿ o "Zoom" a cualquier parte de la pantalla, y se oculta o muestra; se recuerda
function zoomPanel(){const zp=$('zoom'),zs=$('zshow'),K='recursion-zoom-panel';if(!zp||!zs)return;let s={},g=null;
  try{s=JSON.parse(localStorage.getItem(K))||{}}catch(_){}
  const keep=()=>{try{localStorage.setItem(K,JSON.stringify(s))}catch(_){}};
  const put=()=>{zp.hidden=!!s.off;zs.hidden=!s.off;const el=s.off?zs:zp;
    if(s.x==null){for(const e of[zp,zs])e.style.left=e.style.top=e.style.bottom='';return}
    const x=Math.max(4,Math.min(innerWidth-el.offsetWidth-4,s.x)),y=Math.max(4,Math.min(innerHeight-el.offsetHeight-4,s.y));
    for(const e of[zp,zs]){e.style.left=x+'px';e.style.top=y+'px';e.style.bottom='auto'}};
  zp.addEventListener('pointerdown',e=>{if(!e.target.closest('.zgrip,.zl'))return;const r=zp.getBoundingClientRect();
    g={dx:e.clientX-r.left,dy:e.clientY-r.top};zp.setPointerCapture(e.pointerId);zp.classList.add('mov');e.preventDefault()});
  zp.addEventListener('pointermove',e=>{if(!g)return;s.x=e.clientX-g.dx;s.y=e.clientY-g.dy;put()});
  const end=()=>{if(!g)return;g=null;zp.classList.remove('mov');const r=zp.getBoundingClientRect();s.x=r.left;s.y=r.top;keep()};
  zp.addEventListener('pointerup',end);zp.addEventListener('pointercancel',end);
  $('zhide').addEventListener('click',()=>{s.off=1;put();keep();zs.focus()});
  zs.addEventListener('click',()=>{s.off=0;put();keep();zp.querySelector('[data-zoom="fit"]').focus()});
  addEventListener('resize',put);put()}

// "Ver todo": aleja el árbol hasta que quepa completo en el ancho de la pantalla (sin pasar de 100%)
function fitZoom(){const tr=$('tree'),sg=document.querySelector('.stage');if(!tr||!sg)return;
  setZoom(Math.max(ZMIN,Math.min(1,(sg.clientWidth-40)/tr.offsetWidth)));sg.scrollLeft=0;
  scrollTo({top:sg.getBoundingClientRect().top+scrollY-90,behavior:RM.matches?'auto':'smooth'})}

// ---- lección de cada problema: cómo se divide (o qué decisión genera las ramas), resolver, combinar y caso base ----
const lessonH=L=>L?`<table class="steps">${L.pasos.map(([k,t])=>`<tr><th>${k}</th><td>${t}</td></tr>`).join('')}</table>${L.extra||''}`:'';

window.RV={SCI,esc,parseNums,randNums,cell,row,srow,dn,cap,ptr,B,tip,list,span,ready,find,parentOf,afterDone,cat,
  get st(){return st},
  newState(){st={n:0,sel:null,msg:'',root:null};hist=[];return st},
  mk:f=>Object.assign({id:'n'+(st.n++),kids:null,comb:false},f),
  key:v=>({k:'e'+(st.n++),v}),
  msg(m){st.msg=m;return true},
  err(m){shake=true;st.msg='✗ '+m;return false},
  // deja al nodo listo para combinar y devuelve la instrucción para el estudiante
  toCombine:n=>A.toCombine(n),
  defs:{},
  def(k,a){RV.defs[k]=a},
  // Arranca la página con todos los ejemplos registrados; cada uno guarda su propio avance.
  start(){const D=RV.defs,keys=Object.keys(D),sel=$('alg'),store={};let cur=null;
    setTheme(document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));setZoom(Z);zoomPanel();
    sel.innerHTML=keys.map(k=>`<option value="${k}">${esc(D[k].name)}</option>`).join('');
    const keep=()=>{if(cur&&st)store[cur]={st,hist,vals:$('vals').value}};
    // progreso guardado: el árbol de cada ejemplo queda en el navegador; ✓ marca los ejemplos terminados
    const pack=()=>{keep();const o={};for(const k in store)o[k]={...store[k],hist:store[k].hist.slice(-30)};return{ver:VER,cur,store:o}};
    const mark=()=>[...sel.options].forEach(o=>{const s=o.value===cur?st:store[o.value]?.st;o.textContent=(s?.root?.state==='done'?'✓ ':'')+D[o.value].name});
    // felicitaciones al terminar un ejercicio: el resultado, el avance y un botón al siguiente
    const isDone=k=>(k===cur?st:store[k]?.st)?.root?.state==='done',dlg=$('congrats');
    onDone=()=>{const n=keys.filter(isDone).length,i=keys.indexOf(cur),next=[...keys.slice(i+1),...keys.slice(0,i)].find(k=>!isDone(k));
      $('cg-msg').innerHTML=`Terminaste <b>${esc(A.name)}</b>: armaste el árbol completo y llegaste a la respuesta.`;
      $('cg-res').innerHTML=st.msg.replace(/^¡Listo!\s*/,'');
      $('cg-prog').textContent=n===keys.length?`¡Completaste los ${n} ejercicios!`:`Llevas ${n} de ${keys.length} ejercicios terminados.`;
      $('cg-bar').style.width=Math.round(100*n/keys.length)+'%';
      const nb=$('cg-next');nb.hidden=!next;nb.dataset.k=next||'';nb.textContent=next?`Siguiente: ${D[next].name}`:'';
      if(dlg.showModal&&!dlg.open)dlg.showModal()};
    $('cg-next').addEventListener('click',e=>{dlg.close();location.hash=e.currentTarget.dataset.k});
    $('cg-stay').addEventListener('click',()=>dlg.close());
    let tm=0;onSave=()=>{mark();clearTimeout(tm);tm=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(pack()))}catch(_){}},250)};
    function use(k){if(!D[k])k=keys[0];if(k===cur)return;keep();cur=k;A=D[k];sel.value=k;
      document.body.dataset.alg=k;$('h1').textContent=A.h1;$('desc').textContent=A.desc;document.title=A.title+' · AprendeAlgo';$('intro').innerHTML=A.intro;$('vals').setAttribute('aria-label',A.label);
      $('lesson-body').innerHTML=lessonH(A.lesson);$('lesson').hidden=!A.lesson;
      const s=store[k];if(s){st=s.st;hist=s.hist;$('vals').value=s.vals}else{$('vals').value=A.sample;A.fresh(A.parse(A.sample))}
      $('err').textContent='';drag=cut=null;render()}
    const fromHash=()=>location.hash.slice(1);
    sel.addEventListener('change',()=>{location.hash=sel.value;use(sel.value)});
    addEventListener('hashchange',()=>use(fromHash()));
    $('f').addEventListener('submit',e=>{e.preventDefault();const v=A.parse($('vals').value);if(typeof v==='string'){$('err').textContent=v;return}$('err').textContent='';A.fresh(v);render()});
    $('rnd').addEventListener('click',()=>{$('vals').value=A.random();$('err').textContent='';A.fresh(A.parse($('vals').value));render()});
    new ResizeObserver(()=>draw()).observe($('tree'));
    const boot=d=>{if(d&&d.ver===VER&&d.store){for(const k in d.store)if(D[k]&&d.store[k].st?.root)store[k]=d.store[k]}
      use(D[fromHash()]?fromHash():d?.cur&&D[d.cur]?d.cur:keys[0])};
    let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY))}catch(_){}
    const H=window.claude?.hot;H?.snapshot?.(pack);
    H?.ready?H.ready(d=>boot(d?.store?d:saved)):boot(H?.data?.store?H.data:saved)}};
})();
