// Mochila 0/1 (programación dinámica), traída de "La Bóveda de la Mochila" de AprendeAlgo
// · Decisión que genera las ramas: el primer objeto que queda va o no va. Se arrastra a 🎒 (va) o a 🚫 (no va);
//   si va, la rama es una mochila con C − peso kg; si no va, la misma mochila. Hay que revisar los dos casos.
// · Caso base: no quedan objetos → $0.
// · Combina: a la rama en que el objeto va se le suma su valor y se escoge la de mayor valor.
{
const S=()=>RV.st;
const EMO=['🏺','👑','🧭','📜'];
const ob=i=>S().objs[i];
function dp(c,i,memo={}){const O=S().objs;if(i>=O.length)return 0;const key=c+','+i;if(key in memo)return memo[key];
  let b=dp(c,i+1,memo);if(O[i].w<=c)b=Math.max(b,O[i].v+dp(c-O[i].w,i+1,memo));return memo[key]=b}
function mk(c,i,via=null){if(i>=S().objs.length)return RV.mk({c,i,via,state:'done',base:true,best:0});return RV.mk({c,i,via,state:'raw'})}
const has=(n,z)=>(n.kids||[]).some(k=>k.n.via===z);
const kid=(n,z)=>n.kids.find(k=>k.n.via===z).n;
const complete=n=>has(n,'skip')&&(has(n,'take')||ob(n.i).w>n.c);
const left=n=>S().objs.slice(n.i).map(o=>o.e).join(' ')||'ninguno';
const chip=o=>`${o.e} ${o.w} kg · $${o.v}`;
const res=n=>`<div class="arr"><span class="fx ok">valor $${n.best}</span></div>`;

function decide(n,z){const o=ob(n.i);
  if(has(n,z))return RV.err(`Ya existe la rama en que ${o.e} ${z==='take'?'va':'no va'}.`);
  if(z==='take'&&o.w>n.c)return RV.err(`${o.e} pesa ${o.w} kg y en la mochila caben ${n.c} kg: no cabe. Solo queda dejarlo fuera.`);
  n.kids=n.kids||[];n.kids.push({n:mk(z==='take'?n.c-o.w:n.c,n.i+1,z)});n.kids.sort((a,b)=>(a.n.via==='take')-(b.n.via==='take'));
  const t=z==='take'?`✓ ${o.e} va: ocupa ${o.w} kg, así que quedan ${n.c} − ${o.w} = ${n.c-o.w} kg para los objetos que siguen. Nueva rama.`
    :`✓ ${o.e} no va: no ocupa espacio, siguen libres los ${n.c} kg para los objetos que siguen. Nueva rama.`;
  if(!complete(n)){n.state='gen';return RV.msg(t+` Falta el otro caso: que ${o.e} ${z==='take'?'no vaya':'sí vaya'}. Hay que revisar los dos antes de bajar.`)}
  n.state='split';
  return RV.msg(t+(o.w>n.c?` (${o.e} no cabe, así que no hay rama en que vaya.)`:'')+' Nivel completo. '+(n.kids.some(k=>k.n.state!=='done')?'Toca una rama para resolverla.':RV.toCombine(n)))}

// Combinar: sumar el valor del objeto a la rama en que va y escoger la de mayor valor
function comb(n,el,target){const o=ob(n.i);
  if(n.state==='add'){
    if(el.dataset.pick)return RV.err(`Antes de comparar, súmale a la rama en que ${o.e} va su valor ($${o.v}): arrastra ${o.e} a esa rama.`);
    if(!target){S().msg=`Arrastra ${o.e} al espacio punteado de la rama en que va.`;return null}
    const b=kid(n,'take').best;n.state='pick';
    return RV.msg(`✓ Con ${o.e}: $${b} + $${o.v} = $${b+o.v}. Ahora <b>toca la opción con más valor</b>.`)}
  const z=el.dataset.pick;if(!z)return null;
  const val=q=>kid(n,q).best+(q==='take'?o.v:0),zs=n.kids.map(k=>k.n.via),mx=Math.max(...zs.map(val));
  if(val(z)<mx){const w=zs.find(q=>val(q)===mx);return RV.err(`Esa opción da $${val(z)}, pero ${w==='take'?'con':'sin'} ${o.e} se llega a $${mx}: buscamos el <b>mayor</b> valor.`)}
  n.win=z;n.best=val(z);n.state='done';n.comb=true;
  const t=`Mochila de ${n.c} kg: lo mejor es ${z==='take'?'llevar':'no llevar'} ${o.e}, con $${n.best}.`;
  if(n===S().root)return RV.msg(`¡Listo! ${t}`);RV.msg('✓ '+t);RV.afterDone(n);return true}

RV.def('mochila',{name:'Mochila (PD)',title:'Mochila interactiva',h1:'La mochila',sample:'4:10, 5:9, 3:5; 8',label:'Objetos (peso:valor) y capacidad separados por punto y coma, por ejemplo 4:10, 5:9, 3:5; 8',
  intro:'<p><b>Entrada:</b> una mochila que aguanta C kg y varios objetos, cada uno con su <b>peso</b> y su <b>valor</b>. Cada objeto es único y no se puede partir: va completo o no va.</p><p><b>Salida:</b> el <b>mayor valor</b> que se puede llevar sin pasarse del peso. Por ejemplo, con 8 kg y los objetos 🏺 (4 kg, $10), 👑 (5 kg, $9) y 🧭 (3 kg, $5), la respuesta es $15: 🏺 + 🧭.</p><p><b>Idea (programación dinámica):</b> en vez de probar todas las combinaciones, se decide <b>un objeto a la vez</b>: va o no va. Cada caso deja un subproblema del mismo tipo, con un objeto menos.</p>',
  desc:'Arrastra el objeto a 🎒 (va) o a 🚫 (no va): cada caso crea una rama. Revisa los dos casos antes de bajar; luego resuelve las ramas, súmale el valor del objeto a la rama en que va y escoge la de mayor valor.',
  lesson:{pasos:[
    ['Decisión','Se piensa en <b>un solo objeto</b>, el primero que queda: o va en la mochila o no va. <b>No va:</b> queda la misma mochila de C kg con los objetos que siguen. <b>Va:</b> queda una mochila de C − peso kg con los objetos que siguen.'],
    ['Resolver 🎁','Cada caso es el mismo problema, con un objeto menos: se resuelve con una <b>llamada recursiva</b>.'],
    ['Combinar','A la rama en que el objeto va se le <b>suma su valor</b>; luego se escoge la de <b>mayor valor</b>.'],
    ['Caso base','Si no quedan objetos, el valor es <b>$0</b>.']],
    extra:'<p>Un objeto que pesa más que lo que queda en la mochila no cabe: solo queda dejarlo fuera.</p><p><b>Función de recurrencia</b> (V(c, i): mejor valor con capacidad c usando los objetos desde el i):</p><p class="rec">V(c, n+1) = 0<br>V(c, i) = máx( V(c, i+1) , V(c − wᵢ, i+1) + vᵢ )   si wᵢ ≤ c<br>V(c, i) = V(c, i+1)   si wᵢ &gt; c</p><p><b>Subestructura óptima:</b> la mejor mochila se arma con la mejor solución de uno de sus dos subproblemas.</p>'},
  doneRoot:'Mayor valor encontrado',doneSub:'Mochila resuelta',
  parse(s){const p=s.split(/[;|]/);if(p.length!==2)return'Escribe los objetos (peso:valor) y la capacidad separados por punto y coma, por ejemplo 4:10, 5:9, 3:5; 8.';
    const it=p[0].split(/[\s,]+/).filter(Boolean).map(x=>x.split(':').map(Number));
    if(!it.length||it.some(q=>q.length!==2||q.some(y=>!Number.isInteger(y)||y<1)))return'Cada objeto se escribe peso:valor con enteros positivos, por ejemplo 4:10.';
    if(it.length>4)return'Usa a lo más 4 objetos.';
    if(it.some(([w,v])=>w>20||v>99))return'Los pesos van hasta 20 kg y los valores hasta $99.';
    const c=Number(p[1].replace(/kg/i,'').trim());if(!Number.isInteger(c)||c<1||c>20)return'La capacidad debe ser un entero entre 1 y 20 kg.';
    return{o:it.map(([w,v],k)=>({e:EMO[k],w,v})),c}},
  random(){const P=[['4:10, 5:9, 3:5',8],['2:3, 3:4, 4:5',5],['5:9, 3:5, 2:2',7],['4:10, 2:2, 3:5',6]],q=P[Math.floor(Math.random()*P.length)];return q[0]+'; '+q[1]},
  fresh(v){const st=RV.newState();st.objs=v.o;st.root=mk(v.c,0);st.sel=st.root.id;
    st.msg=`La mochila aguanta ${v.c} kg. Decide el primer objeto, ${v.o[0].e}: <b>arrástralo</b> a 🎒 si va o a 🚫 si no va. Hay que revisar los dos casos.`},
  top(n,live){const p=RV.parentOf(n.id),open=live&&(n.state==='raw'||n.state==='gen')&&!(p&&p.state==='gen');
    let h=`<div data-top="${n.id}"${n.kids?` data-src="${n.id}"`:''}><div class="arr"><span class="fx">🎒 Mochila de <b>${n.c} kg</b> · objetos ${left(n)}</span></div>`;
    if(open)h+=`<div class="mz"><span class="fx obj" data-drag data-p="${n.id}">${chip(ob(n.i))}</span><div class="arr">`
      +`<span class="fx zone${has(n,'take')?' used':''}" data-drop data-p="${n.id}" data-z="take">🎒 va</span><span class="fx zone${has(n,'skip')?' used':''}" data-drop data-p="${n.id}" data-z="skip">🚫 no va</span></div></div>`;
    h+='</div>';
    if(n.how==='rec')h+=RV.dn('recursivo')+res(n);
    return h},
  baseSol:n=>RV.dn('caso base: no quedan objetos')+res(n),
  bottom(n){if(n.state!=='add'&&n.state!=='pick'&&!n.comb)return'';const o=ob(n.i),tap=n.state==='pick'||n.state==='add';
    const c=n.kids.map(k=>{const q=k.n.via,a=tap?` data-drag data-p="${n.id}" data-pick="${q}"`:'',w=n.win===q?' win':'';
      if(q==='skip')return`<span class="chip${w}"${a}>sin ${o.e}: <b>$${k.n.best}</b></span>`;
      return`<span class="chip${w}"${a}>con ${o.e}: $${k.n.best} + ${n.state==='add'?`<span class="slot" data-drop data-p="${n.id}">?</span>`:`$${o.v} = <b>$${k.n.best+o.v}</b>`}</span>`}).join('<i>·</i>');
    let h=`<div class="cand" data-cmb="${n.id}">${c}</div>`;
    if(n.state==='add')h+=`<div class="mz"><span class="fx obj" data-drag data-p="${n.id}">${chip(o)}</span></div>`;
    return h+(n.comb?res(n):'')},
  edge:(n,x)=>`<span class="et">${n.kids[x].n.via==='take'?'con':'sin'} ${ob(n.i).e}</span>`,
  locked(n){const p=RV.parentOf(n.id);return p&&p.state==='gen'?`Antes de seguir, completa este nivel: falta revisar el otro caso de ${ob(p.i).e}.`:''},
  toCombine(n){const o=ob(n.i);
    if(has(n,'take')){n.state='add';return`Las ramas están resueltas. En la rama en que ${o.e} va falta sumar su valor: <b>arrastra ${o.e}</b> al espacio punteado de esa rama.`}
    n.state='pick';return`La rama está resuelta. Como ${o.e} no cabe, hay una sola opción: toca su resultado para subirlo.`},
  bar(n,root){
    if(n.state==='gen')return[RV.tip('Falta el otro caso: arrastra el objeto a la otra zona')];
    if(n.state==='add')return[RV.tip('Arrastra el objeto a la rama en que va')];
    if(n.state==='pick')return[RV.tip('Toca la opción con más valor')];
    return[RV.tip('Arrastra el objeto a 🎒 va o a 🚫 no va'),!root&&RV.B('rec','🎁 Resolver recursivamente')]},
  act(n,a){if(a==='rec'){n.how='rec';n.best=dp(n.c,n.i);n.state='done';
    RV.msg(`Llamada recursiva: la mejor mochila de ${n.c} kg con ${left(n)} vale $${n.best}.`);RV.afterDone(n);return true}},
  onDrag(n,{el,target}){
    if(n.state==='add'||n.state==='pick')return comb(n,el,target);
    if(n.state!=='raw'&&n.state!=='gen')return null;
    if(!target||!target.dataset.z){S().msg=`Arrastra ${ob(n.i).e} a <b>🎒 va</b> (lo metes) o a <b>🚫 no va</b> (lo dejas fuera).`;return null}
    return decide(n,target.dataset.z)},
  selMsg:n=>({raw:'Mochila seleccionada. Decide su primer objeto o resuélvela recursivamente.',gen:'Falta el otro caso de este objeto.',split:'Resuelve sus ramas; con las dos resueltas, se combinan.',add:'Súmale el valor del objeto a la rama en que va.',pick:'Escoge la opción con más valor.',done:'Esta mochila ya está resuelta.'})[n.state]
});
}
