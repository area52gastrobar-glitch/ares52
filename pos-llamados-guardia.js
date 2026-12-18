/* 🛡 CONTROL DE LLAMADOS (QR de las mesas)
   El QR de la mesa es un enlace fijo: cualquiera que lo tenga (o le haya tomado foto) puede mandar llamados, incluso
   desde fuera del bar, y no deja nombre ni teléfono. Aquí se controla desde el programa:
   · cada celular queda marcado con un código propio (no dice quién es, pero sí que es el mismo aparato);
   · si un mismo celular llama desde varias mesas, o demasiadas veces, se bloquea solo y se avisa;
   · caja y administración pueden bloquear un celular, silenciar una mesa o apagar todos los llamados;
   · los llamados repetidos de una mesa se muestran como uno solo.
   Se guarda en config/llamadosGuardia (lectura pública, para que la página del cliente también lo respete). */
var llGuardia={};
var LLG={ventanaMesas:30*60000,mesasMax:3,ventanaRafaga:10*60000,rafagaMax:8};
function _llgPuede(){return !!usuarioActivo&&['admin','subadmin','cajero'].indexOf(usuarioActivo.rol)>=0;}
function _llgCod(d){return d?String(d).slice(0,4).toUpperCase():'—';}
function _llgDevBloq(d){return !!(d&&llGuardia.dev&&llGuardia.dev[d]);}
function _llgMesaSil(m){var x=llGuardia.mesa&&llGuardia.mesa[_llgClaveMesa(m)];return !!(x&&Number(x.hasta)>a52Ahora());}
function _llgClaveMesa(m){return 'm'+String(m==null?'':m).replace(/[^A-Za-z0-9]/g,'').slice(0,8);}
function _llgIgnorado(l){
  if(llGuardia.off===true)return true;
  if(_llgDevBloq(l.d))return true;
  if(!l.d&&llGuardia.soloId===true)return true;
  return _llgMesaSil(l.mesa);
}
/* Celulares que han llamado en las últimas 12 horas, con lo que hicieron */
function llgCelulares(){
  var ah=a52Ahora(),m={};
  Object.keys(a52Llamados||{}).forEach(function(k){
    var l=a52Llamados[k]||{};if(l.mesa==null)return;var d=l.d||'';
    var o=m[d]||(m[d]={d:d,n:0,mesas:{},mesas30:{},n10:0,ult:0,nombres:{},notas:[]});
    o.n++;o.mesas[String(l.mesa)]=1;o.ult=Math.max(o.ult,l.ts||0);
    if(ah-(l.ts||0)<=LLG.ventanaMesas)o.mesas30[String(l.mesa)]=1;
    if(ah-(l.ts||0)<=LLG.ventanaRafaga)o.n10++;
    if(l.nombre)o.nombres[String(l.nombre)]=1;if(l.nota&&o.notas.length<3)o.notas.push(String(l.nota));
  });
  return Object.keys(m).map(function(d){var o=m[d];o.listaMesas=Object.keys(o.mesas);o.bloq=_llgDevBloq(d);
    o.sospechoso=!!d&&(Object.keys(o.mesas30).length>=LLG.mesasMax||o.n10>=LLG.rafagaMax);return o;}).sort(function(a,b){return (b.sospechoso?1:0)-(a.sospechoso?1:0)||b.n-a.n;});
}
function llgBloquear(d,auto,motivo){
  if(!d||_llgDevBloq(d))return;
  if(!auto&&llGuardia.ok&&llGuardia.ok[d]){var q=ref('config/llamadosGuardia/ok/'+d);if(q)q.remove().catch(function(){});}
  fbSet('config/llamadosGuardia/dev/'+d,{ts:a52Ahora(),auto:!!auto,motivo:String(motivo||'').slice(0,80),por:auto?'':((usuarioActivo&&usuarioActivo.nombre)||'')});
}
// Al desbloquear a mano queda «de confianza» por 12 horas, para que la vigilancia no lo vuelva a bloquear enseguida
function llgDesbloquear(d){fbSet('config/llamadosGuardia/ok/'+d,a52Ahora());var r=ref('config/llamadosGuardia/dev/'+d);if(r)r.remove().catch(function(){});}
function llgSilenciarMesa(m,horas){fbSet('config/llamadosGuardia/mesa/'+_llgClaveMesa(m),{mesa:String(m),hasta:a52Ahora()+(horas||2)*3600000,por:(usuarioActivo&&usuarioActivo.nombre)||''});}
function llgOirMesa(m){var r=ref('config/llamadosGuardia/mesa/'+_llgClaveMesa(m));if(r)r.remove().catch(function(){});}
function llgApagar(si){fbSet('config/llamadosGuardia/off',si?true:null);}
function llgSoloId(si){fbSet('config/llamadosGuardia/soloId',si?true:null);}
/* Vigilancia: el celular que llama desde varias mesas o en ráfaga se bloquea solo (lo hace el equipo de caja o administración) */
function _llgVigilar(){
  if(!_llgPuede())return;
  llgCelulares().forEach(function(o){
    if(!o.d||o.bloq||!o.sospechoso)return;
    var conf=llGuardia.ok&&llGuardia.ok[o.d];if(conf&&a52Ahora()-Number(conf)<12*3600000)return;
    var porMesas=Object.keys(o.mesas30).length>=LLG.mesasMax,mot=porMesas?('Llamó desde '+Object.keys(o.mesas30).length+' mesas en media hora'):('Mandó '+o.n10+' llamados en 10 minutos');
    llgBloquear(o.d,true,mot);
    try{showToast('🛡 Se bloqueó solo un celular (código '+_llgCod(o.d)+')<br><span style="font-size:12px;opacity:.9">'+esc(mot)+'. Revíselo en Menú → Control de llamados.</span>','#f97316',7000);}catch(e){}
  });
}
function llgPanel(){
  if(!_llgPuede()){showToast('Solo caja o administración','#ef4444');return;}
  var ah=a52Ahora(),cs=llgCelulares(),min=function(ts){var m=Math.max(0,Math.round((ah-ts)/60000));return m<1?'ahora':m<60?'hace '+m+' min':'hace '+Math.round(m/60)+' h';};
  var bloqueados=Object.keys(llGuardia.dev||{}).filter(function(d){return !cs.some(function(o){return o.d===d;});});
  var mesasSil=Object.keys(llGuardia.mesa||{}).map(function(k){return llGuardia.mesa[k];}).filter(function(x){return x&&Number(x.hasta)>ah;});
  var mesasCon={};Object.keys(a52Llamados||{}).forEach(function(k){var l=a52Llamados[k]||{};if(l.mesa!=null)mesasCon[String(l.mesa)]=(mesasCon[String(l.mesa)]||0)+1;});
  var fila='display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--border)';
  var bt=function(txt,fn,color){return'<button onclick="'+fn+';llgPanel()" style="flex:none;background:transparent;border:1px solid '+(color||'var(--border)')+';color:'+(color||'var(--text)')+';border-radius:9px;padding:7px 10px;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap">'+txt+'</button>';};
  modal2('<div style="font-weight:800;font-size:16px;margin-bottom:4px">🛡 Control de llamados</div>'
    +'<div style="color:var(--muted);font-size:12px;line-height:1.45;margin-bottom:10px">Llamados que llegan por el QR de las mesas en las últimas 12 horas. Cada celular tiene un código: no dice quién es la persona, pero sí que es el mismo aparato.</div>'
    +'<div style="max-height:62vh;overflow-y:auto">'
    +'<div style="'+fila+';align-items:center"><div style="flex:1"><b>'+(llGuardia.off===true?'🔕 Llamados apagados':'🔔 Llamados encendidos')+'</b><div style="color:var(--muted);font-size:11px">'+(llGuardia.off===true?'Nadie puede llamar por el QR. La carta y la cuenta siguen funcionando.':'Apáguelos si hay alguien molestando y no logra bloquearlo.')+'</div></div>'+(llGuardia.off===true?bt('Encender','llgApagar(false)','#22c55e'):bt('Apagar todos','llgApagar(true)','#ef4444'))+'</div>'
    +'<div style="'+fila+';align-items:center"><div style="flex:1"><b>'+(llGuardia.soloId===true?'Solo se aceptan celulares identificados':'Se aceptan llamados sin identificar')+'</b><div style="color:var(--muted);font-size:11px">Los llamados sin código vienen de una página vieja o de alguien que no usa la página del bar. '+(llGuardia.soloId===true?'':'Si lo activa, esos se ignoran.')+'</div></div>'+(llGuardia.soloId===true?bt('Aceptar todos','llgSoloId(false)'):bt('Solo identificados','llgSoloId(true)','#f5a623'))+'</div>'
    +'<div style="color:var(--muted);font-size:10px;font-weight:800;letter-spacing:1px;margin:14px 0 2px">CELULARES</div>'
    +(cs.length?cs.map(function(o){
      var nombres=Object.keys(o.nombres).slice(0,3).join(', ');
      return'<div style="'+fila+'"><div style="flex:1;min-width:0"><b>'+(o.d?'Código '+_llgCod(o.d):'Sin identificar')+'</b> '+(o.bloq?'<span style="color:#ef4444;font-weight:800;font-size:11px">· BLOQUEADO'+((llGuardia.dev[o.d]||{}).auto?' (automático)':'')+'</span>':o.sospechoso?'<span style="color:#f5a623;font-weight:800;font-size:11px">· ⚠ SOSPECHOSO</span>':'')
        +'<div style="font-size:12px;margin-top:2px">'+o.n+' llamado'+(o.n===1?'':'s')+' · mesa'+(o.listaMesas.length===1?'':'s')+' '+esc(o.listaMesas.slice(0,8).join(', '))+' · '+min(o.ult)+'</div>'
        +(nombres?'<div style="color:var(--muted);font-size:11px">Nombre que escribió: '+esc(nombres)+'</div>':'')
        +(o.notas.length?'<div style="color:var(--muted);font-size:11px;font-style:italic">«'+esc(o.notas.join('» «'))+'»</div>':'')+'</div>'
        +(o.d?(o.bloq?bt('Desbloquear','llgDesbloquear(\''+o.d+'\')'):bt('🚫 Bloquear','llgBloquear(\''+o.d+'\',false,\'Bloqueado a mano\')','#ef4444')):'')+'</div>';
    }).join(''):'<div style="color:var(--muted);font-size:12px;padding:10px 0">No hay llamados en las últimas 12 horas.</div>')
    +(bloqueados.length?'<div style="color:var(--muted);font-size:10px;font-weight:800;letter-spacing:1px;margin:14px 0 2px">BLOQUEADOS DE DÍAS ANTERIORES</div>'+bloqueados.map(function(d){return'<div style="'+fila+';align-items:center"><div style="flex:1"><b>Código '+_llgCod(d)+'</b></div>'+bt('Desbloquear','llgDesbloquear(\''+d+'\')')+'</div>';}).join(''):'')
    +'<div style="color:var(--muted);font-size:10px;font-weight:800;letter-spacing:1px;margin:14px 0 2px">MESAS</div>'
    +(Object.keys(mesasCon).length||mesasSil.length?Object.keys(mesasCon).filter(function(m){return !_llgMesaSil(m);}).sort().map(function(m){return'<div style="'+fila+';align-items:center"><div style="flex:1"><b>Mesa '+esc(m)+'</b> <span style="color:var(--muted);font-size:12px">· '+mesasCon[m]+' llamado'+(mesasCon[m]===1?'':'s')+'</span></div>'+bt('Silenciar 2 horas','llgSilenciarMesa(\''+esc(m).replace(/'/g,'')+'\',2)')+'</div>';}).join('')
      +mesasSil.map(function(x){return'<div style="'+fila+';align-items:center"><div style="flex:1"><b>Mesa '+esc(x.mesa)+'</b> <span style="color:#f5a623;font-size:12px;font-weight:800">· silenciada</span></div>'+bt('Volver a oír','llgOirMesa(\''+esc(x.mesa).replace(/'/g,'')+'\')')+'</div>';}).join('')
      :'<div style="color:var(--muted);font-size:12px;padding:10px 0">Ninguna mesa ha llamado.</div>')
    +'</div><button class="btn btn-full" style="margin-top:12px" onclick="closeModal2()">Cerrar</button>');
}
(function(){
  var _pend=window.a52LlamadosPend,_atender=window.a52LlamadoAtender,_pintar=window.a52LlamadosPintar,_menu=window.a52HerrMenuHtml;
  // Lo que se muestra: sin los ignorados, y un solo aviso por mesa (los repetidos se cuentan)
  if(typeof _pend==='function')window.a52LlamadosPend=function(){
    var vistos={},sal=[];
    _pend.apply(this,arguments).forEach(function(l){
      if(_llgIgnorado(l))return;
      var k=String(l.mesa)+'|'+(l.zona||'');
      if(vistos[k]){vistos[k]._rep.push(l._k);return;}
      var c={};Object.keys(l).forEach(function(x){c[x]=l[x];});c._rep=[];vistos[k]=c;sal.push(c);
    });
    sal.forEach(function(c){if(c._rep.length)c.motivo=(c.motivo||'Llama a la mesera')+' (llamó '+(c._rep.length+1)+' veces)';});
    window._llgRep={};sal.forEach(function(c){window._llgRep[c._k]=c._rep;});
    return sal;
  };
  if(typeof _atender==='function')window.a52LlamadoAtender=function(k){
    var reps=(window._llgRep&&window._llgRep[k])||[];
    _atender.apply(this,arguments);reps.forEach(function(r){_atender(r);});
  };
  if(typeof _pintar==='function')window.a52LlamadosPintar=function(){
    try{_llgVigilar();}catch(e){}
    var r=_pintar.apply(this,arguments);
    try{var f=document.getElementById('a52-llamados');
      if(f&&_llgPuede()){var pend=window.a52LlamadosPend().slice(0,8);
        Array.prototype.forEach.call(f.children,function(card,i){var l=pend[i];if(!l||card.querySelector('.llg-b'))return;
          var b=document.createElement('button');b.className='llg-b';b.textContent=l.d?'🚫 Bloquear este celular (código '+_llgCod(l.d)+')':'🛡 Control de llamados';
          b.style.cssText='width:100%;margin-top:6px;background:transparent;color:#8a8ab5;border:1px solid #2a2a45;border-radius:9px;padding:6px;font-size:11px;font-weight:700;cursor:pointer';
          b.onclick=function(){if(l.d){llgBloquear(l.d,false,'Bloqueado desde el aviso');showToast('🚫 Celular '+_llgCod(l.d)+' bloqueado. Sus llamados ya no aparecen.','#ef4444',3500);}else llgPanel();};
          card.appendChild(b);});}}catch(e){}
    return r;
  };
  if(typeof _menu==='function')window.a52HerrMenuHtml=function(){
    var h=_menu.apply(this,arguments);if(!_llgPuede())return h;
    var n=Object.keys(llGuardia.dev||{}).length;
    return h+'<button onclick="closeModal2();llgPanel()" style="width:100%;margin-top:10px;background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:12px;cursor:pointer;color:var(--text);font-weight:700;font-size:13px;text-align:left">🛡 Control de llamados'
      +(llGuardia.off===true?' <span style="color:#ef4444">· apagados</span>':n?' <span style="color:#f5a623">· '+n+' bloqueado'+(n===1?'':'s')+'</span>':'')+'</button>';
  };
  var puesto=false,t=setInterval(function(){
    var d=getDb();if(!d||puesto)return;puesto=true;clearInterval(t);
    d.ref('config/llamadosGuardia').on('value',function(s){llGuardia=s.val()||{};try{if(usuarioActivo)a52LlamadosPintar();}catch(e){}},function(){});
  },800);
})();
