// Aplanar listas anidadas
// · Divide: la lista se corta en todas sus comas de primer nivel; cada pedazo es un subproblema.
// · Caso base: una lista con 0 o 1 número ya está aplanada.
// · Combina: concatenar a mano, arrastrando los pedazos aplanados en el mismo orden.
{
const {esc,list}=RV,S=()=>RV.st;
const isL=e=>Array.isArray(e);
const txt=e=>isL(e)?'['+e.map(txt).join(', ')+']':String(e.v);
const flat=l=>l.flatMap(e=>isL(e)?flat(e):[e]);
const Sb=v=>RV.span('hi',v);
const wrap=x=>isL(x)?x.map(wrap):RV.key(x);
const pc=ctx=>ctx&&ctx.piece||''; // la fila final se arrastra al resultado del padre
// un pedazo que es una sola sublista se "desenvuelve": aplanar([[...]]) = aplanar([...])
function mk(l){while(l.length===1&&isL(l[0]))l=l[0];
  if(l.length<=1)return RV.mk({list:l,cuts:[],state:'done',base:true,flat:l.slice()});
  return RV.mk({list:l,cuts:[],state:'raw'})}
const segs=n=>{const g=[0,...n.cuts,n.list.length];return g.slice(1).map((b,i)=>[g[i],b])};
function build(n,old){n.kids=segs(n).map(([a,b])=>{const key=a+'-'+b;if(old[key])return old[key];const e=n.list.slice(a,b);
  const k=e.length===1&&!isL(e[0])?{it:e[0]}:{n:mk(e.length===1?e[0]:e)};k.s=key;return k})}
// Todas las listas se dibujan igual: corchetes y comas como texto, cada número en su casilla.
// Con n (fila superior de un nodo) las comas de primer nivel son lugares de corte.
function lstH(items,o={}){const{live=false,c='',n=null,pc=()=>''}=o,sep='<span class="cmx">, </span>',L='<span class="br">[</span>',R='<span class="br">]</span>';
  const inner=e=>isL(e)?`<span class="sl">${L}${e.map(inner).join(sep)}${R}</span>`:RV.cell(e,c,live);
  return`<span class="lst">${L}${items.map((e,k)=>n?(k?`<span class="cm${n.cuts.includes(k)?' cutm':''}" data-g="${k}">, </span>`:'')+`<span class="el${pc(k)}"${isL(e)?' data-l="1"':''}>${inner(e)}</span>`:(k?sep:'')+inner(e)).join('')}${R}</span>`}
const flatH=(items,live,attr)=>`<div class="arr"${attr}>${lstH(items,{live,c:'ok'})}</div>`;
const ktxt=k=>k.n?txt(k.n.list):'['+esc(k.it.v)+']';

function gapAt(r,x){
  for(const c of r.querySelectorAll('.cm')){const b=c.getBoundingClientRect();if(x>=b.left-6&&x<=b.right+6)return{g:+c.dataset.g}}
  for(const c of r.querySelectorAll('.el')){const b=c.getBoundingClientRect();if(x<b.left||x>b.right)continue;
    return{err:c.dataset.l?`Ese corte cae dentro de la sublista ${Sb(c.textContent)}. Desde aquí solo se corta en las comas de esta lista; para entrar en ella, sepárala primero y córtala en su propio recuadro.`:`No se puede cortar el número ${esc(c.textContent)}: corta en una de las comas.`}}
  return{err:'Corta en una de las comas que separan los elementos.'}}

function count(x,d=1){if(d>6)throw 0;return x.reduce((s,e)=>s+(isL(e)?count(e,d+1):1),0)}
function rand(d=0){const n=2+Math.floor(Math.random()*3);return Array.from({length:n},()=>d<2&&Math.random()<.4?rand(d+1):1+Math.floor(Math.random()*9))}

RV.def("aplanar",{intro:"<p><b>Entrada:</b> una lista cuyos elementos son números u otras listas, anidadas a cualquier profundidad.</p><p><b>Salida:</b> una lista con todos los números, en el mismo orden y sin anidamiento. Por ejemplo, [1, [2, [3, 4]], 5] da [1, 2, 3, 4, 5].</p><p><b>Idea:</b> se separa la lista en sus elementos; cada sublista se aplana recursivamente y los resultados se concatenan en orden.</p>",name:"Aplanar listas anidadas",title:"Aplanar listas anidadas",h1:"Aplanar listas anidadas",sample:"[1, [2, [3, 4]], [5, 6], 7]",label:"Lista anidada de entrada",desc:"Toca una lista para seleccionarla. Córtala en todas sus comas deslizando el dedo: al separar sus elementos aparecen los subproblemas. Aplánalos y concatena arrastrando los pedazos en orden. Cada paso queda registrado con flechas.",
  lesson:{pasos:[
    ['Dividir','Se separa la lista en sus elementos, cortando en <b>todas sus comas</b>. Se recorre elemento por elemento: no se parte a la mitad.'],
    ['Resolver 🎁','Un número ya está listo. Cada sub-lista es el mismo problema, más chico: se aplana con una <b>llamada recursiva</b>.'],
    ['Combinar','Se concatenan los pedazos aplanados <b>en el mismo orden</b> en que estaban.'],
    ['Caso base','Una lista con <b>0 o 1</b> número ya está aplanada.']]},
  doneRoot:'Lista aplanada',doneSub:'Sublista aplanada',
  parse(s){s=s.trim();if(!s.startsWith('['))s='['+s+']';let v;
    try{v=JSON.parse(s)}catch(_){return'Formato inválido. Usa corchetes y comas, por ejemplo [1, [2, 3], 4].'}
    const ok=x=>isL(x)?x.every(ok):typeof x==='number'&&isFinite(x);if(!ok(v))return'Solo se permiten números y listas.';
    let c;try{c=count(v)}catch(_){return'Máximo 6 niveles de anidamiento.'}
    return c>16?'Máximo 16 números en total.':v},
  random(){let v;do v=rand();while(count(v)>12||!v.some(isL));return JSON.stringify(v).replace(/,/g,', ')},
  fresh(v){const st=RV.newState();st.root=mk(wrap(v));st.sel=st.root.id;
    st.msg=st.root.state==='raw'?'Lista cargada. <b>Córtala en todas sus comas</b> deslizando el dedo de arriba hacia abajo; al separar todos los elementos aparecen los subproblemas.':'Esta lista ya es un caso base: aplanarla no cambia nada.'},
  top(n,live,ctx){const cuttable=live&&n.state==='raw';
    const sg=segs(n),pk=k=>n.cuts.length?(sg.findIndex(([a,b])=>a<=k&&k<b)%2?' pb':' pa'):'';
    const attr=` data-top="${n.id}"`+(n.kids?` data-src="${n.id}"`:'')+(cuttable?` data-cut="${n.id}"`:'');
    let h=`<div class="arr"${attr}>${lstH(n.list,{live:live&&n.state==='raw',n,pc:pk})}</div>`;
    if(n.how==='rec')h+=RV.dn('recursivo')+flatH(n.flat,live,pc(ctx));
    return h},
  baseSol:(n,live,ctx)=>RV.dn('caso base')+flatH(n.flat,live,pc(ctx)),
  leaf:(k,live)=>flatH([k.it],live,''),
  bottom:(n,live,ctx)=>n.state==='cat'?RV.cat.row(n):n.comb?flatH(n.flat,live,` data-cmb="${n.id}"`+pc(ctx))+RV.cap('concatenado'):'',
  kid:(n,x)=>RV.cat.kid(n,x),
  // Combinar: concatenar a mano
  piece:k=>k.n?k.n.flat:[k.it],
  toCombine(n){RV.cat.start(n);return'Todos los pedazos están aplanados. <b>Concatena</b>: arrastra al resultado cada pedazo, en el mismo orden de la lista.'},
  catErr:n=>`Aplanar conserva el orden original: ahora va ${Sb(ktxt(n.kids[n.cat]))}.`,
  catDone(n){n.flat=n.out;
    if(n===S().root)return RV.msg(`¡Listo! Concatenando los pedazos en orden, la lista aplanada es ${list(n.flat)}.`);
    RV.msg(`✓ Concatenado en orden: ${list(n.flat)}.`);RV.afterDone(n);return true},
  bar(n,root){const B=RV.B;
    if(n.state==='cat')return[RV.tip('Arrastra al resultado los pedazos aplanados, en orden')];
    return[RV.tip(n.cuts.length?(n.list.length-2===n.cuts.length?'✂ Falta 1 corte':`✂ Faltan ${n.list.length-1-n.cuts.length} cortes`):'✂ Corta la lista en sus comas deslizando el dedo'),!root&&B('rec','🎁 Aplanar recursivamente')];},
  act(n,a){
    if(a==='rec'){n.how='rec';n.flat=flat(n.list);n.state='done';RV.msg(`Llamada recursiva: aplanar(${esc(txt(n.list))}) devuelve ${list(n.flat)}.`);RV.afterDone(n);return true}},
  cutTip:()=>'Para cortar, desliza el dedo de arriba hacia abajo cruzando una de las comas de la lista.',
  cut(n,pos){if(n.state!=='raw')return null;
    const g=gapAt(pos.r,pos.x);if(g.err)return RV.err(g.err);
    if(n.cuts.includes(g.g))return RV.err('Ya está cortado ahí.');
    n.cuts.push(g.g);n.cuts.sort((x,y)=>x-y);const left=n.list.length-1-n.cuts.length;
    if(left)return RV.msg(`✂ Corte hecho. ${left===1?'Falta 1 corte':'Faltan '+left+' cortes'}: hay que separar cada elemento antes de pasar al siguiente nivel.`);
    build(n,{});n.state='split';const nx=n.kids.find(k=>k.n&&k.n.state!=='done');
    return RV.msg(`✂ Lista separada en todos sus elementos. Subproblemas: ${n.kids.map(k=>Sb(ktxt(k))).join(' · ')}. `+(nx?'Toca una sublista para resolverla.':RV.toCombine(n)))},
  onDrag:(n,o)=>n.state==='cat'?RV.cat.take(n,o):null,
  selMsg:n=>({raw:'Subproblema seleccionado. ¿Cortarlo en sus comas o aplanarlo recursivamente?',split:'Cuando todas las sublistas estén aplanadas, se concatenan.',cat:'Concatenando: arrastra los pedazos en orden.',done:'Esta lista ya está aplanada.'})[n.state]
});
}
