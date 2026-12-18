/* 🔒 CIERRE DE COCINA
   Un botón en la pestaña Cocina cierra la cocina por esa noche. Mientras esté cerrada:
   · en el programa no se puede agregar comida (ni combos con comida) a ninguna mesa, desde ningún equipo;
   · la carta de los clientes avisa «Cocina cerrada» y marca la comida como no disponible;
   · las bebidas, licores y demás siguen igual, y lo que ya estaba pedido a cocina no se toca.
   Se guarda en config/cocinaCerrada (lectura pública, escritura solo de equipos aprobados).
   Se reabre con el mismo botón, y sola a las 11:00 a.m. del día siguiente por si nadie se acuerda. */
var cocinaCierre=null;
function cocinaEstaCerrada(){var c=cocinaCierre;return !!(c&&c.cerrada===true&&(!c.hasta||Date.now()<Number(c.hasta)));}
function _ccEsComida(p){return !!p&&(p.esComida===true||/cocina|comida/i.test(String(p.cat||'')));}
function _ccPuede(){return !!usuarioActivo&&['admin','subadmin','cajero','cocinero'].indexOf(usuarioActivo.rol)>=0;}
function _ccHasta(){var d=new Date();if(d.getHours()>=11)d.setDate(d.getDate()+1);d.setHours(11,0,0,0);return d.getTime();}
function _ccHora(ts){try{return new Date(ts).toLocaleTimeString('es-CO',{hour:'numeric',minute:'2-digit'});}catch(e){return'';}}
function _ccComboTieneComida(cb){
  return ((cb&&cb.ingredientes)||[]).some(function(ing){
    if(!ing)return false;
    if(ing.tipo==='categoria')return /cocina|comida/i.test(String(ing.cat||''))||menu.some(function(m){return (m.cat===ing.cat||m.subcat===ing.cat)&&_ccEsComida(m);});
    if(ing.ingId!=null)return true;   // insumo de cocina suelto
    var id=ing.prodId!=null?ing.prodId:ing.pid;
    return _ccEsComida(menu.find(function(m){return m.id==id;}));
  });
}
function _ccAvisoBloqueo(nombre){
  showToast('🔒 Cocina cerrada<br><span style="font-size:12px;opacity:.9">'+esc(nombre||'Ese producto')+' no se puede pedir. '
    +(_ccPuede()?'Para venderlo, abra la cocina en la pestaña Cocina.':'Avísele a la caja si hay que abrirla.')+'</span>','#ef4444',4200);
}
function pedirCierreCocina(){
  if(!_ccPuede()){showToast('Solo caja, cocina o administración pueden cerrar la cocina','#ef4444');return;}
  modal2('<div style="font-weight:800;font-size:16px;margin-bottom:8px">🔒 ¿Cerrar la cocina?</div>'
    +'<div style="color:var(--muted);font-size:13px;line-height:1.5;margin-bottom:14px">Nadie podrá agregar comida a las mesas y la carta de los clientes avisará que la cocina cerró. '
    +'Lo que ya está pedido se sigue preparando. Las bebidas siguen normal.<br><br>Se abre de nuevo con este mismo botón, o sola mañana a las 11:00 a.m.</div>'
    +'<button class="btn btn-full" style="background:#ef4444;color:#fff;margin-bottom:8px" onclick="confirmarCierreCocina()">🔒 Sí, cerrar cocina</button>'
    +'<button class="btn btn-full" onclick="closeModal2()">Cancelar</button>');
}
function confirmarCierreCocina(){
  closeModal2();
  fbSet('config/cocinaCerrada',{cerrada:true,desde:Date.now(),hasta:_ccHasta(),por:(usuarioActivo&&usuarioActivo.nombre)||''});
  showToast('🔒 Cocina cerrada. La carta de los clientes ya lo muestra.','#f97316',3500);
}
function abrirCocinaDeNuevo(){
  if(!_ccPuede()){showToast('Solo caja, cocina o administración pueden abrir la cocina','#ef4444');return;}
  fbSet('config/cocinaCerrada',{cerrada:false,desde:Date.now(),por:(usuarioActivo&&usuarioActivo.nombre)||''});
  showToast('🔓 Cocina abierta de nuevo','#22c55e',3000);
}
function _ccTarjeta(){
  var c=cocinaCierre||{},cerrada=cocinaEstaCerrada();
  if(cerrada)return'<div style="background:rgba(239,68,68,.12);border:2px solid #ef4444;border-radius:14px;padding:14px;margin-bottom:14px">'
    +'<div style="font-weight:900;font-size:16px;color:#ef4444">🔒 COCINA CERRADA</div>'
    +'<div style="color:var(--muted);font-size:13px;margin:4px 0 10px">'+(c.por?'La cerró '+esc(c.por):'Cerrada')+(c.desde?' a las '+_ccHora(c.desde):'')
    +'. No se puede pedir comida y la carta de los clientes lo avisa.</div>'
    +(_ccPuede()?'<button class="btn btn-green btn-full" onclick="abrirCocinaDeNuevo()">🔓 Abrir cocina</button>':'')+'</div>';
  if(!_ccPuede())return'';
  return'<div style="display:flex;justify-content:flex-end;margin-bottom:12px"><button class="btn" style="border:1px solid #ef4444;color:#ef4444;background:transparent" onclick="pedirCierreCocina()">🔒 Cerrar cocina</button></div>';
}
function _ccFranja(){
  var f=document.getElementById('cc-franja'),ver=cocinaEstaCerrada()&&!!usuarioActivo;
  if(!ver){if(f)f.style.display='none';return;}
  if(!f){
    f=document.createElement('div');f.id='cc-franja';
    f.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));z-index:900;background:#ef4444;color:#fff;font-weight:800;font-size:12.5px;padding:7px 14px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.45);cursor:pointer;white-space:nowrap';
    f.onclick=function(){try{var r=usuarioActivo&&ROLES[usuarioActivo.rol];if(r&&r.tabs.indexOf('cocina')>=0)setTab('cocina');}catch(e){}};
    document.body.appendChild(f);
  }
  f.textContent='🔒 Cocina cerrada';f.style.display='block';
}
(function(){
  // Bloqueo al agregar: todas las formas de pedir (mesas, comandera, venta rápida, tamaños y combos) pasan por estas funciones
  var _item=window.agregarItem,_qty=window.agregarItemQty,_var=window.abrirSelectorVariante,_combo=window.agregarComboAPedido,_cocina=window.renderCocina,_render=window.render;
  var frena=function(pid){
    if(!cocinaEstaCerrada())return false;
    var p=menu.find(function(m){return m.id===pid;});
    if(!_ccEsComida(p))return false;
    _ccAvisoBloqueo(p.nombre);return true;
  };
  if(typeof _item==='function')window.agregarItem=function(pid){if(frena(pid))return;return _item.apply(this,arguments);};
  if(typeof _qty==='function')window.agregarItemQty=function(pid){if(frena(pid))return;return _qty.apply(this,arguments);};
  if(typeof _var==='function')window.abrirSelectorVariante=function(pid){if(frena(pid))return;return _var.apply(this,arguments);};
  if(typeof _combo==='function')window.agregarComboAPedido=function(cbId){
    if(cocinaEstaCerrada()){var cb=combos.find(function(c){return c.id===cbId;});if(cb&&_ccComboTieneComida(cb)){_ccAvisoBloqueo('El combo «'+cb.nombre+'» trae comida y');return;}}
    return _combo.apply(this,arguments);
  };
  if(typeof _cocina==='function')window.renderCocina=function(){return _ccTarjeta()+_cocina.apply(this,arguments);};
  if(typeof _render==='function')window.render=function(){var r=_render.apply(this,arguments);_ccFranja();return r;};
  // El aviso es de lectura pública: se escucha apenas hay base, sin esperar el ingreso
  var puesto=false,t=setInterval(function(){
    var d=getDb();if(!d||puesto)return;puesto=true;clearInterval(t);
    d.ref('config/cocinaCerrada').on('value',function(s){
      cocinaCierre=s.val()||null;_ccFranja();
      if(usuarioActivo&&typeof tabActual!=='undefined'&&(tabActual==='cocina'))render();
    },function(){});
  },800);
  setInterval(_ccFranja,60000);   // se quita sola cuando pasa la hora de reapertura
})();
