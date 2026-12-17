// Quicksort
// · Divide: reorganizar (partition de Lomuto con intercambios a mano) y cortar sobre el pivote.
// · Caso base: 0 o 1 elemento.
// · Combina: concatenar a mano, arrastrando en orden menores + pivote + mayores.
{
const {list}=RV,S=()=>RV.st;
const L=v=>RV.span('lo',v),H=v=>RV.span('hi',v),P=v=>RV.span('pv',v);
const mk=items=>RV.mk(items.length<=1?{items,state:'done',base:true}:{items,state:'raw'});
const vals=n=>n.items.map(x=>x.v);
const pc=ctx=>ctx&&ctx.piece||''; // la fila final se arrastra al resultado del padre

function cls(n,k){const s=n.state,last=n.items.length-1;
  if(s==='part'){const{i,j,hint}=n.p,o=j<last?j:last,need=i!==o&&(j<last?n.items[j].v<=n.items[last].v:true),x=hint&&need&&(k===i||k===o)?' sw':'';
    if(k===last)return'pv'+x;if(k<i)return'lo'+x;if(k<j)return'hi'+x;if(k===j)return'cur'+x;return x}
  if(s==='parted'){const pp=n.p.pp;return k<pp?'lo':k===pp?'pv':'hi'}
  return s==='done'?'ok':''}

const endHint=n=>n.p.j===n.items.length-1?' j llegó al pivote: falta dejar el pivote en su lugar.':'';
function parted(n){const p=n.p,pv=n.items[p.i].v;p.pp=p.i;p.hint=false;n.state='parted';
  return RV.msg(`✓ El pivote ${P(pv)} quedó en la posición ${p.i}, su lugar definitivo. Ahora <b>corta</b> el arreglo deslizando el dedo de arriba hacia abajo sobre el pivote.`)}
function advance(n){const p=n.p,a=n.items,hi=a.length-1,pv=a[hi].v;
  if(p.j<hi){const x=a[p.j].v;
    if(x<=pv&&p.i!==p.j)return RV.err(`No puedes avanzar todavía: ${L(x)} ≤ ${P(pv)}, así que debe pasar a la zona de menores. Hay que intercambiarlo primero.`);
    if(x<=pv){RV.msg(`✓ ${L(x)} ≤ ${P(pv)} y ya está en la posición i: no hay que intercambiar, avanzan i y j.`);p.i++}
    else RV.msg(`✓ ${H(x)} &gt; ${P(pv)}: se queda en la zona de mayores, solo avanza j.`);
    p.j++;p.hint=false;S().msg+=endHint(n);return true}
  if(p.i!==hi)return RV.err(`Aún no termina: el pivote ${P(pv)} tiene que quedar en la posición i=${p.i}. Intercámbialo con ese número.`);
  return parted(n)}
function trySwap(n,a,b){const p=n.p,it=n.items,hi=it.length-1,pv=it[hi].v,x=Math.min(a,b),y=Math.max(a,b);
  if(p.j<hi){
    if(x===p.i&&y===p.j){
      if(it[p.j].v>pv)return RV.err(`${H(it[p.j].v)} &gt; ${P(pv)}: no va a la zona de menores, así que no se intercambia. Debes avanzar j.`);
      [it[x],it[y]]=[it[y],it[x]];RV.msg(`✓ Bien: ${L(it[p.i].v)} entra a la zona de menores. Avanzan i y j.`);p.i++;p.j++;p.hint=false;S().msg+=endHint(n);return true}
    if(y===hi)return RV.err('Todavía no es momento de mover el pivote: primero j tiene que recorrer todo el arreglo.');
    if(it[p.j].v<=pv&&p.i!==p.j)return RV.err(`Ese no. El número que hay que mover es el que está en j=${p.j}, y va a la posición i=${p.i}.`);
    return RV.err(`Ahora no corresponde ningún intercambio: ${H(it[p.j].v)} es mayor que el pivote ${P(pv)}.`)}
  if(x===p.i&&y===hi){[it[x],it[y]]=[it[y],it[x]];return parted(n)}
  return RV.err(`Ya terminó el recorrido: solo falta llevar el pivote ${P(pv)} a la posición i=${p.i}.`)}
function hint(n){const p=n.p,a=n.items,hi=a.length-1,pv=a[hi].v;p.hint=true;
  if(p.j<hi){const x=a[p.j].v;
    RV.msg(x<=pv&&p.i!==p.j?`Pista: ${L(x)} ≤ ${P(pv)}. Arrastra el número en j sobre el que está en i.`:x<=pv?`Pista: ${L(x)} ≤ ${P(pv)} pero ya está en i. Toca <b>Avanzar j</b>.`:`Pista: ${H(x)} &gt; ${P(pv)}. Toca <b>Avanzar j</b>.`)}
  else RV.msg(p.i!==hi?`Pista: arrastra el pivote ${P(pv)} sobre el número en i=${p.i}.`:'Pista: el pivote ya está en su lugar. Toca <b>Terminar partición</b>.');
  return null}

RV.def("quicksort",{intro:"<p><b>Entrada:</b> un arreglo A de n números.</p><p><b>Salida:</b> los mismos números ordenados de menor a mayor.</p><p><b>Idea:</b> se elige un pivote y se reorganiza el arreglo con los menores a su izquierda y los mayores a su derecha. Luego se ordena cada lado recursivamente y basta concatenar.</p>",name:"Quicksort",title:"Quicksort interactivo",h1:"Quicksort, paso a paso",sample:"6, 3, 9, 1, 8, 2, 7, 5",label:"Arreglo de entrada (números separados por coma)",desc:"Toca un subarreglo para seleccionarlo. Reorganiza con intercambios hechos a mano, córtalo deslizando el dedo sobre el pivote y concatena arrastrando las partes en orden. Cada paso queda registrado con flechas.",
  lesson:{pasos:[
    ['Dividir','Se elige un <b>pivote</b> y se reorganiza el arreglo: los <b>menores o iguales</b> quedan a su izquierda y los <b>mayores</b> a su derecha. Se corta sobre el pivote.'],
    ['Resolver 🎁','Cada lado se ordena con una <b>llamada recursiva</b>. Confiamos en que la llamada hace su trabajo.'],
    ['Combinar','Se juntan en orden: <b>[menores] + [pivote] + [mayores]</b>. No hace falta comparar nada más.'],
    ['Caso base','Un arreglo con <b>0 o 1</b> elementos ya está ordenado: se devuelve tal cual.']],
    extra:'<p><b>🌳 El pivote decide el árbol.</b> Si el pivote cae cerca de la <b>mitad</b>, cada nivel divide el tamaño por 2: hay unos <b>log₂ n</b> niveles y en cada uno se compara cerca de n números → <b>O(n log n)</b>. Si el pivote es siempre el <b>menor</b> (o el mayor), un lado queda vacío y el otro tiene n − 1: el árbol es una <b>escalera</b> de n niveles → <b>O(n²)</b>.</p>'},
  doneRoot:'Arreglo ordenado',doneSub:'Subarreglo ordenado',
  parse:RV.parseNums,random:()=>RV.randNums(),
  fresh(v){const st=RV.newState();st.root=mk(v.map(RV.key));st.sel=st.root.id;
    st.msg='Arreglo listo. Toca <b>Reorganizar</b> para hacer la partición alrededor de un pivote.'},
  top(n,live,ctx){const top=` data-top="${n.id}"`,fin=n.state==='done'?pc(ctx):'';
    if(!n.orig)return RV.row(n.items,{live,c:k=>cls(n,k),attr:top+(n.state==='raw'&&live?` data-cut="${n.id}"`:'')+fin});
    let h=RV.srow(n.orig,'',top)+RV.dn(n.how==='rec'?'recursivo':'reorganizar');
    if(n.kids)return h+RV.srow(n.pvals,k=>k<n.pp?'lo':k===n.pp?'pv'+(k?' cutat':''):k===n.pp+1?'hi cutat':'hi',` data-src="${n.id}"`);
    const part=n.state==='part'&&live;
    h+=RV.row(n.items,{live,c:k=>cls(n,k),cattr:part?()=>` data-drag data-drop data-p="${n.id}"`:null,attr:(n.state==='parted'&&live?` data-cut="${n.id}"`:'')+fin});
    if(n.state==='part'){const last=n.items.length-1;h+=RV.ptr(n.items.length,k=>[k===n.p.i?'i':'',k===n.p.j&&k<last?'j':''].filter(Boolean).join('·'))}
    return h},
  bottom:(n,live,ctx)=>n.state==='cat'?RV.cat.row(n):n.comb?RV.row(n.items,{live,c:'ok',attr:` data-cmb="${n.id}"`+pc(ctx)})+RV.cap('concatenado'):'',
  kid:(n,x)=>RV.cat.kid(n,x),
  // Combinar: concatenar a mano
  piece:k=>k.n?k.n.items:[k.it],
  toCombine(n){RV.cat.start(n);return`Los dos lados están ordenados. <b>Concatena</b>: arrastra al resultado, en orden, los ${L('menores')}, el ${P('pivote')} y los ${H('mayores')}.`},
  catErr:n=>`Ahora va${['n los menores',' el pivote','n los mayores'][n.cat]}: el resultado es ${L('menores')} + ${P('pivote')} + ${H('mayores')}, en ese orden.`,
  catDone(n){n.items=n.out;
    if(n===S().root)return RV.msg(`¡Listo! Menores + pivote + mayores, cada parte ya ordenada, forman ${list(n.items)}. Basta con concatenar: la partición hizo el trabajo.`);
    RV.msg(`✓ Concatenado: ${list(n.items)}.`);RV.afterDone(n);return true},
  bar(n,root){const B=RV.B;
    if(n.state==='raw')return[B('part','Reorganizar','pri'),!root&&B('rec','🎁 Ordenar recursivamente')];
    if(n.state==='part')return[B('adv',n.p.j>=n.items.length-1?'Terminar partición':'Avanzar j','pri'),B('hint','Pista')];
    if(n.state==='cat')return[RV.tip('Arrastra al resultado, en orden: menores, pivote y mayores')];
    return[RV.tip('✂ Corta el arreglo: desliza el dedo de arriba hacia abajo sobre el pivote')]},
  act(n,a){
    if(a==='part'){n.orig=vals(n);n.how='part';n.state='part';n.p={i:0,j:0,hint:false};
      return RV.msg(`Pivote = ${P(n.items[n.items.length-1].v)} (el último; toca otro número si prefieres ese). Mira el número en <b>j</b>: si es mayor, avanza j; si es menor o igual, arrástralo sobre el de <b>i</b>.`)}
    if(a==='adv')return advance(n);
    if(a==='hint')return hint(n);
    if(a==='rec'){n.orig=vals(n);n.how='rec';n.items.sort((p,q)=>p.v-q.v);n.state='done';
      RV.msg(`Llamada recursiva: quicksort(${list(n.items)}) vuelve ordenado.`);RV.afterDone(n);return true}},
  cutTip:n=>n.state==='parted'?'Para cortar, desliza el dedo de arriba hacia abajo cruzando el pivote.':'Para dividir, desliza el dedo de arriba hacia abajo cruzando el arreglo.',
  cut(n,pos){
    if(n.state==='raw')return RV.err('Quicksort divide <b>alrededor del pivote</b>: primero hay que reorganizar (partition) para saber dónde cortar.');
    const pp=n.p.pp;
    if(!(pos.cell===pp||(pos.cell==null&&(pos.gap===pp||pos.gap===pp+1))))return RV.err(`En Quicksort el corte pasa por el pivote ${P(n.items[pp].v)}: así quedan los ${L('menores')} a un lado y los ${H('mayores')} al otro.`);
    n.pp=pp;n.pvals=vals(n);const l=mk(n.items.slice(0,pp)),r=mk(n.items.slice(pp+1));
    n.kids=[{n:l},{it:n.items[pp],c:'pv'},{n:r}];n.state='split';
    const t=n.kids.find(k=>k.n&&k.n.state!=='done');
    return RV.msg(`✂ Cortado en ${list(l.items)}, pivote ${P(n.items[pp].v)} y ${list(r.items)}. Los de 0 o 1 elemento ya están ordenados. `+(t?'Toca un subarreglo para resolverlo.':RV.toCombine(n)))},
  onDrag(n,o){if(n.state==='cat')return RV.cat.take(n,o);
    if(n.state!=='part')return null;const{el,target,moved}=o,k=+el.dataset.x,hi=n.items.length-1;
    if(!moved){if(n.p.j===0&&k!==hi){[n.items[k],n.items[hi]]=[n.items[hi],n.items[k]];return RV.msg(`Nuevo pivote ${P(n.items[hi].v)}: se movió al final para hacer la partición.`)}
      RV.msg('Para intercambiar, arrastra un número y suéltalo encima del otro.');return null}
    if(!target){RV.msg('Suelta el número justo encima del otro para intercambiarlos.');return null}
    return trySwap(n,k,+target.dataset.x)},
  selMsg:n=>({raw:'Subarreglo seleccionado. ¿Reorganizar u ordenar recursivamente?',part:'Partición en curso.',parted:'Partición hecha: ahora córtalo sobre el pivote.',split:'Cuando ambos lados estén ordenados, se concatenan.',cat:'Concatenando: arrastra las partes en orden.',done:'Este subarreglo ya está ordenado.'})[n.state]
});
}
