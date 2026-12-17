// Mergesort
// · Divide: cortar por la mitad con la tijera.
// · Caso base: 0 o 1 elemento.
// · Combina: mezclar a mano, arrastrando al resultado el menor entre i y j.
{
const {list}=RV,S=()=>RV.st;
const L=v=>RV.span('lo',v),H=v=>RV.span('hi',v);
const mk=items=>RV.mk(items.length<=1?{items,state:'done',base:true}:{items,state:'raw'});
const vals=a=>a.map(x=>x.v);
const halves=n=>[n.kids[0].n.items,n.kids[1].n.items];
function correct(n){const m=n.m,[A,B]=halves(n);if(m.i>=A.length)return'R';if(m.j>=B.length)return'L';return A[m.i].v<=B[m.j].v?'L':'R'}

// fila final de un nodo; ctx la marca cuando el padre está mezclando
function fin(n,live,ctx,attr){
  if(!ctx)return RV.row(n.items,{live,c:n.state==='done'?'ok':'',attr});
  const t=ctx.taken||0,drag=` data-drag data-side="${ctx.side}" data-p="${ctx.m}"`;
  let h=`<div class="arr"${attr}>${n.items.map((it,k)=>k<t?RV.cell(it,'g',false):RV.cell(it,(ctx.side==='L'?'lo':'hi')+(k===t?' cur'+(ctx.hint?' sw':''):''),live,` data-x="${k}"`+drag)).join('')}</div>`;
  if(t<n.items.length)h+=RV.ptr(n.items.length,k=>k===t?(ctx.side==='L'?'i':'j'):'');
  return h}

function take(n,side,x){const m=n.m,[A,B]=halves(n),Sd=side==='L'?A:B,h=side==='L'?m.i:m.j,pn=side==='L'?'i':'j';
  if(x!==h)return RV.err(`Solo se puede mover el elemento que marca ${pn}: el primero que queda en esa mitad.`);
  const a=m.i<A.length?A[m.i].v:null,b=m.j<B.length?B[m.j].v:null,v=Sd[h].v,V=side==='L'?L(v):H(v);
  if(a!==null&&b!==null&&(side==='L'?a>b:b>a))return RV.err(`${V} no es el menor: compara ${L(a)} (i) con ${H(b)} (j). Al resultado va primero el más chico.`);
  m.out.push({it:Sd[h],s:side});side==='L'?m.i++:m.j++;m.hint=false;
  RV.msg(a!==null&&b!==null?`✓ ${V} es el menor entre ${L(a)} y ${H(b)}: pasa al resultado y avanza ${pn}.`:`✓ La otra mitad ya se vació, así que ${V} se copia directo al resultado.`);
  if(m.out.length===A.length+B.length){n.items=m.out.map(e=>e.it);n.state='done';n.comb=true;n.m=null;
    if(n===S().root)RV.msg(`¡Listo! La mezcla final da ${list(n.items)}, el arreglo completo ordenado.`);
    else{RV.msg(`✓ Mezcla terminada: ${list(n.items)}.`);RV.afterDone(n)}}
  return true}

RV.def("mergesort",{intro:"<p><b>Entrada:</b> un arreglo A de n números.</p><p><b>Salida:</b> los mismos números ordenados de menor a mayor.</p><p><b>Idea:</b> se corta el arreglo por la mitad, se ordena cada mitad recursivamente y se mezclan las dos mitades ordenadas comparando sus primeros elementos.</p>",name:"Mergesort",title:"Mergesort interactivo",h1:"Mergesort, paso a paso",sample:"38, 27, 43, 3, 9, 82, 10",label:"Arreglo de entrada (números separados por coma)",desc:"Toca un subarreglo para seleccionarlo. Córtalo por la mitad deslizando el dedo, ordena las mitades y mézclalas arrastrando el menor entre i y j. Cada paso queda registrado con flechas.",
  lesson:{pasos:[
    ['Dividir','Se corta el arreglo en dos <b>mitades</b>.'],
    ['Resolver 🎁','Cada mitad se ordena con una <b>llamada recursiva</b>. Confiamos en que la llamada hace su trabajo.'],
    ['Combinar','Se <b>mezclan</b> las dos mitades ordenadas: se comparan los primeros que quedan (<b>i</b> y <b>j</b>) y pasa al resultado el menor.'],
    ['Caso base','Un arreglo con <b>0 o 1</b> elementos ya está ordenado.']]},
  doneRoot:'Arreglo ordenado',doneSub:'Subarreglo ordenado',
  parse:RV.parseNums,random:()=>RV.randNums(),
  fresh(v){const st=RV.newState();st.root=mk(v.map(RV.key));st.sel=st.root.id;
    st.msg='Arreglo listo. <b>Córtalo por la mitad</b> deslizando el dedo de arriba hacia abajo entre los dos elementos del medio.'},
  top(n,live,ctx){const top=` data-top="${n.id}"`;
    if(n.how==='rec')return RV.srow(n.orig,'',top)+RV.dn('recursivo')+fin(n,live,ctx,'');
    if(n.kids)return RV.srow(n.svals,k=>k<n.mid?'lo':k===n.mid?'hi cutat':'hi',top+` data-src="${n.id}"`);
    return fin(n,live,ctx,top+(n.state==='raw'&&live?` data-cut="${n.id}"`:''))},
  bottom(n,live,ctx){
    if(n.state==='merging'){const o=n.m.out,rest=n.items.length-o.length;
      return`<div class="arr" data-cmb="${n.id}" data-drop data-p="${n.id}">${o.map(e=>RV.cell(e.it,e.s==='L'?'lo':'hi')).join('')}${Array.from({length:rest},(_,k)=>`<span class="c e${k===0?' nx':''}"></span>`).join('')}</div>`
        +RV.ptr(n.items.length,k=>k===o.length?'k':'')+RV.cap('mezclando')}
    return n.comb?fin(n,live,ctx,` data-cmb="${n.id}"`)+RV.cap('mezclado'):''},
  kid(n,x){const side=x?'R':'L';
    if(n.state==='merging')return{ctx:{side,taken:x?n.m.j:n.m.i,hint:n.m.hint&&correct(n)===side,m:n.id}};
    return{}},
  // Combinar: mezclar a mano
  toCombine(n){n.state='merging';n.m={i:0,j:0,out:[],hint:false};
    return`Las dos mitades están ordenadas. <b>Mezcla</b>: i apunta al primero de la mitad ${L('izquierda')} y j al primero de la ${H('derecha')}. Arrastra al resultado el menor de los dos; el que se mueve hace avanzar su puntero.`},
  bar(n,root){const B=RV.B;
    if(n.state==='raw')return[RV.tip('✂ Corta por la mitad deslizando el dedo'),!root&&B('rec','🎁 Ordenar recursivamente')];
    return[RV.tip('Arrastra al resultado el menor entre i y j'),B('hint','Pista')]},
  act(n,a){
    if(a==='hint'){n.m.hint=true;const[A,B]=halves(n);
      RV.msg(n.m.i<A.length&&n.m.j<B.length?`Pista: compara ${L(A[n.m.i].v)} (i) con ${H(B[n.m.j].v)} (j) y arrastra el menor al primer espacio libre.`:'Pista: una mitad ya se vació; arrastra lo que queda en la otra, en orden.');return null}
    if(a==='rec'){n.orig=vals(n.items);n.how='rec';n.items.sort((p,q)=>p.v-q.v);n.state='done';
      RV.msg(`Llamada recursiva: mergesort(${list(n.items)}) vuelve ordenado.`);RV.afterDone(n);return true}},
  cutTip:()=>'Para cortar, desliza el dedo de arriba hacia abajo entre los dos elementos del medio.',
  cut(n,pos){const len=n.items.length,ok=[Math.floor(len/2),Math.ceil(len/2)];
    if(pos.gap<=0||pos.gap>=len)return RV.err('Corta entre dos elementos del arreglo.');
    if(!ok.includes(pos.gap))return RV.err(`Mergesort corta justo por la mitad, para que las dos partes tengan ${ok[0]===ok[1]?ok[0]+' elementos cada una':ok[0]+' y '+ok[1]+' elementos'}. Ese corte deja ${pos.gap} y ${len-pos.gap}.`);
    const mid=pos.gap;n.svals=vals(n.items);n.mid=mid;n.kids=[{n:mk(n.items.slice(0,mid))},{n:mk(n.items.slice(mid))}];n.state='split';
    const t=n.kids.find(k=>k.n.state!=='done');
    return RV.msg(`✂ Cortado por la mitad: ${list(n.kids[0].n.items)} y ${list(n.kids[1].n.items)}. Un arreglo de 1 elemento ya está ordenado. `+(t?'Toca una mitad para resolverla.':RV.toCombine(n)))},
  onDrag(n,{el,target,moved}){
    if(n.state!=='merging')return null;
    if(moved&&!target){RV.msg('Suelta el número sobre la fila del resultado (mezclando).');return null}
    return take(n,el.dataset.side,+el.dataset.x)},
  selMsg:n=>({raw:'Subarreglo seleccionado. ¿Cortarlo por la mitad u ordenarlo recursivamente?',split:'Cuando ambas mitades estén ordenadas, se mezclan.',merging:'Mezcla en curso.',done:'Este subarreglo ya está ordenado.'})[n.state]
});
}
