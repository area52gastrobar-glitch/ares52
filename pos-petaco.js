/* 📦 PETACOS DE CERVEZA (30 unidades a un solo precio)
   · Se configuran en Admin, junto a los precios de los cubetazos: nombre, cervezas que entran, cantidad y precio.
   · Se venden desde la mesa y desde la comandera. Usan el mismo registro del cubetazo mixto, así que descuentan
     las 30 cervezas del inventario, salen en el kardex y cuadran en caja, ventas y Excel.
   · Se guardan en config/petacos (lectura pública para la carta, escritura solo de equipos aprobados).
   Este archivo lo cargan el programa y la carta de los clientes. */
var PETACO_FABRICA=[{id:'mitica',nombre:'Mítica',precio:160000,tam:30,on:true,busca:'mitica'}];   // mientras nadie guarde otra cosa
var petacos=PETACO_FABRICA.slice();
function petNorm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function petLeer(v){
  if(!v||!v.guardado)return PETACO_FABRICA.slice();
  var l=v.lista?(Array.isArray(v.lista)?v.lista:Object.values(v.lista)):[];
  return l.filter(function(x){return x&&x.nombre&&Number(x.precio)>0&&Number(x.tam)>0;});
}
function petIds(k){return k.prods?(Array.isArray(k.prods)?k.prods:Object.values(k.prods)):[];}
function petTiene(k,p){
  if(!p)return false;
  var ids=petIds(k);
  if(ids.length)return ids.some(function(i){return String(i)===String(p.id);});
  return !!k.busca&&petNorm(p.nombre).indexOf(petNorm(k.busca))>=0;
}
function petActivos(lista){return petacos.filter(function(k){return k.on!==false&&(lista||[]).some(function(p){return p&&p.activo!==false&&petTiene(k,p);});});}

(function(){
  if(typeof renderPanelPedido!=='function')return;   // la carta solo usa lo de arriba
  var _sel=null,_ed=null;
  function haySt(p){if(p.sinStock)return p.disponible===false?0:9999;var s=parseInt(p.stock);return isNaN(s)?0:Math.max(0,s);}
  function cervezasDe(k){return menu.filter(function(p){return p.activo!==false&&petTiene(k,p);});}
  function hayTotal(k){return cervezasDe(k).reduce(function(a,p){return a+haySt(p);},0);}
  function etiqueta(k){return 'Petaco '+k.nombre+' x'+k.tam;}

  /* ── Vender ── */
  window.abrirPetaco=function(id){
    if(!mesaActiva)return;
    var l=petActivos(menu);
    if(!l.length){alert('No hay petacos activos. El administrador los configura en Admin → Precios de cubetazos.');return;}
    var k=id!=null?l.find(function(x){return String(x.id)===String(id);}):(l.length===1?l[0]:null);
    if(!k){
      modal2('<div style="text-align:center;margin-bottom:14px"><div style="font-size:28px">📦</div><div style="font-weight:800;font-size:16px">¿Qué petaco?</div></div>'
        +'<div style="display:flex;flex-direction:column;gap:8px">'+l.map(function(x){var n=Math.floor(hayTotal(x)/x.tam);
          return '<button onclick="abrirPetaco(\''+esc(x.id)+'\')" style="background:var(--card);border:1px solid var(--border);border-radius:10px;padding:14px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;color:var(--text);text-align:left">'
            +'<span style="font-weight:700">'+esc(x.nombre)+' x'+x.tam+(ventaSinStock||n>0?'':'<br><span style="color:#ef4444;font-size:11px">No alcanza el inventario</span>')+'</span><b style="color:var(--accent)">'+fmt(x.precio)+'</b></button>';}).join('')
        +'</div><button class="btn btn-full" style="margin-top:10px" onclick="closeModal2()">Cancelar</button>');
      return;
    }
    var cs=cervezasDe(k),t=hayTotal(k);
    if(!ventaSinStock&&t<k.tam){alert('🚫 No alcanza para un petaco de '+k.nombre+'.\n\nHay '+t+' en inventario y se necesitan '+k.tam+'.');return;}
    var c={};
    var conStock=cs.filter(function(p){return ventaSinStock||haySt(p)>0;});
    if(conStock.length===1)c[conStock[0].id]=k.tam;
    _sel={k:k,ps:conStock,c:c};pintarSel();
  };
  function suma(){return Object.keys(_sel.c).reduce(function(a,i){return a+(_sel.c[i]||0);},0);}
  function pintarSel(){
    var k=_sel.k,s=suma(),falta=k.tam-s,ok=falta===0,b='border:none;border-radius:8px;height:36px;cursor:pointer;font-weight:800;';
    modal2('<div style="text-align:center;margin-bottom:10px"><div style="font-size:28px">📦</div>'
      +'<div style="font-weight:800;font-size:16px">'+esc(etiqueta(k))+'</div>'
      +'<div style="color:var(--accent);font-weight:800;font-size:18px;margin-top:2px">'+fmt(k.precio)+'</div>'
      +'<div style="color:'+(ok?'#22c55e':'#f5a623')+';font-weight:700;font-size:14px;margin-top:4px">'+s+' / '+k.tam+(ok?' ✓':' · faltan '+falta)+'</div></div>'
      +'<div style="max-height:46vh;overflow-y:auto">'+_sel.ps.map(function(p){
        var q=_sel.c[p.id]||0,h=haySt(p),mas=falta>0&&(ventaSinStock||q<h);
        return '<div style="padding:9px 0;border-bottom:1px solid var(--border)"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;font-weight:700"><span>'+(p.emoji||'🍺')+' '+esc(p.nombre)+'</span><span style="color:var(--muted);font-size:11px;font-weight:600">'+(p.sinStock?'':'hay '+h)+'</span></div>'
          +'<div style="display:flex;gap:6px;align-items:center;margin-top:6px">'
          +'<button onclick="petMas(\''+p.id+'\',-1)" '+(q?'':'disabled')+' style="'+b+'width:38px;background:#ef444422;color:#ef4444;opacity:'+(q?1:.35)+'">−</button>'
          +'<b style="min-width:34px;text-align:center;font-size:17px">'+q+'</b>'
          +[1,5].map(function(n){return '<button onclick="petMas(\''+p.id+'\','+n+')" '+(mas?'':'disabled')+' style="'+b+'width:44px;background:#22c55e22;color:#22c55e;opacity:'+(mas?1:.35)+'">+'+n+'</button>';}).join('')
          +'<button onclick="petMas(\''+p.id+'\',999)" '+(mas?'':'disabled')+' style="'+b+'flex:1;background:#38bdf822;color:#38bdf8;font-size:12px;opacity:'+(mas?1:.35)+'">Completar</button></div></div>';
      }).join('')+'</div>'
      +'<button id="pet-ok" onclick="petVender()" '+(ok?'':'disabled')+' style="width:100%;margin-top:14px;background:'+(ok?'#22c55e':'var(--card)')+';color:'+(ok?'#fff':'var(--muted)')+';border:none;border-radius:10px;padding:13px;font-weight:800;font-size:14px;cursor:'+(ok?'pointer':'not-allowed')+'">'+(ok?'✅ Agregar a la mesa':'Faltan '+falta+' cervezas')+'</button>'
      +'<button class="btn btn-full" style="margin-top:8px" onclick="closeModal2()">Cancelar</button>');
  }
  window.petMas=function(pid,n){
    if(!_sel)return;var p=_sel.ps.find(function(x){return String(x.id)===String(pid);});if(!p)return;
    var q=_sel.c[p.id]||0,tope=q+(_sel.k.tam-suma());if(!ventaSinStock)tope=Math.min(tope,haySt(p));
    _sel.c[p.id]=Math.max(0,Math.min(q+n,Math.max(tope,n<0?q:0)));pintarSel();
  };
  window.petVender=function(){
    if(!_sel||!mesaActiva||suma()!==_sel.k.tam)return;
    var s=_sel;_sel=null;closeModal2();      // se borra antes: un doble toque no vende dos
    confirmarCubetazoMixto(s.c,s.k.tam,Number(s.k.precio),etiqueta(s.k));
  };

  /* ── Botones en la mesa, la comandera y Admin ── */
  var _panel=renderPanelPedido;
  window.renderPanelPedido=function(){
    var h=_panel.apply(this,arguments);
    if(!a52Mod('cubetazos')||!petActivos(menu).length)return h;
    // Arriba del buscador, uno por petaco y con su precio: así no se pierde entre las categorías
    var i=h.indexOf('<input id="busq-ped"'),j=i<0?-1:h.lastIndexOf('<div',i);if(j<0)return h;
    var fila='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+petActivos(menu).map(function(k){
      return '<button onclick="abrirPetaco(\''+esc(k.id)+'\')" style="flex:1 1 150px;background:#a855f722;color:#d8b4fe;border:1px solid #a855f7;border-radius:10px;padding:11px 12px;font-size:13px;font-weight:800;cursor:pointer">📦 '+esc(etiqueta(k))+' · '+fmt(k.precio)+'</button>';}).join('')+'</div>';
    return h.slice(0,j)+fila+h.slice(j);
  };
  if(typeof cmdPintar==='function'){
    var _cmdP=cmdPintar;
    window.cmdPintar=function(){
      var r=_cmdP.apply(this,arguments);
      if(mesaActiva&&a52Mod('cubetazos')&&petActivos(menu).length){
        var c=document.querySelector('#cmd #cmd-cuerpo .cmd-chips');
        if(c){var b=document.createElement('button');b.className='cmd-chip';b.type='button';b.textContent='📦 Petaco';b.onclick=function(){abrirPetaco();};c.insertBefore(b,c.children[1]||null);}
      }
      return r;
    };
  }
  if(typeof renderAdmin==='function'){
    var _adm=renderAdmin;
    window.renderAdmin=function(){
      var h=_adm.apply(this,arguments);if(typeof h!=='string')return h;
      var ancla='onclick="guardarPreciosCubetazo()">💾 Guardar precios</button>';
      return h.replace(ancla,ancla+'<button class="btn btn-full" style="margin-top:8px;border:1px solid #a855f7;color:#c084fc;background:transparent" onclick="petAdmin()">📦 Petacos: precios y cervezas ('+petActivos(menu).length+')</button>');
    };
  }

  /* ── Configurar ── */
  function puede(){return !!usuarioActivo&&usuarioActivo.rol==='admin';}
  function guardar(l,msg){
    petacos=l;
    fbSet('config/petacos',{guardado:true,lista:l.map(function(k){return {id:String(k.id),nombre:k.nombre,precio:Number(k.precio),tam:Number(k.tam),on:k.on!==false,busca:k.busca||'',prods:petIds(k)};}),por:usuarioActivo.nombre||'',ts:Date.now()});
    showToast(msg,'#22c55e');render();petAdmin();
  }
  window.petAdmin=function(){
    if(!puede()){showToast('Solo el administrador cambia los petacos','#ef4444');return;}
    modal2('<div style="font-weight:800;font-size:16px;margin-bottom:4px">📦 Petacos de cerveza</div><div style="color:var(--muted);font-size:12px;margin-bottom:12px">Un precio por todo el petaco. Al venderlo se descuentan todas las cervezas del inventario.</div>'
      +(petacos.length?petacos.map(function(k){var n=cervezasDe(k);return '<div style="border:1px solid var(--border);border-radius:10px;padding:11px;margin-bottom:8px;opacity:'+(k.on===false?.55:1)+'"><div style="display:flex;justify-content:space-between;gap:8px"><b>'+esc(k.nombre)+' x'+k.tam+'</b><b style="color:var(--accent)">'+fmt(k.precio)+'</b></div>'
        +'<div style="color:var(--muted);font-size:11px;margin:3px 0 8px">'+fmt(Math.round(k.precio/k.tam))+' por cerveza · '+(n.length?n.map(function(p){return esc(p.nombre);}).join(', '):'<span style="color:#ef4444">ninguna cerveza de la carta coincide</span>')+'</div>'
        +'<div style="display:flex;gap:6px"><button class="btn" style="flex:1" onclick="petEditar(\''+esc(k.id)+'\')">✏️ Editar</button><button class="btn" style="flex:1" onclick="petApagar(\''+esc(k.id)+'\')">'+(k.on===false?'🟢 Activar':'⚪ Apagar')+'</button></div></div>';}).join(''):'<div style="color:var(--muted);text-align:center;padding:16px">No hay petacos.</div>')
      +'<button class="btn btn-green btn-full" onclick="petEditar()">+ Nuevo petaco</button><button class="btn btn-full" style="margin-top:8px" onclick="closeModal2()">Cerrar</button>');
  };
  window.petApagar=function(id){if(!puede())return;var l=petacos.map(function(k){return String(k.id)===String(id)?Object.assign({},k,{on:k.on===false}):k;});guardar(l,'📦 Petaco actualizado');};
  window.petEditar=function(id){
    if(!puede())return;
    var k=petacos.find(function(x){return String(x.id)===String(id);})||{id:'p'+Date.now().toString(36),nombre:'',precio:'',tam:30,on:true,nuevo:true};
    _ed=k;
    var cs=menu.filter(function(p){return p.esCerveza||/cerve/i.test(String(p.cat||'')+' '+String(p.subcat||''))||petTiene(k,p);}).sort(function(a,b){return String(a.nombre).localeCompare(String(b.nombre));});
    var lab='<div style="color:var(--muted);font-size:11px;margin:10px 0 3px">';
    modal2('<div style="font-weight:800;font-size:16px">'+(k.nuevo?'Nuevo petaco':'Editar petaco')+'</div>'
      +lab+'Nombre (ej: Mítica)</div><input class="inp" id="pet-nom" maxlength="30" value="'+esc(k.nombre)+'"/>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div>'+lab+'Precio del petaco</div><input class="inp money" id="pet-pre" type="text" inputmode="numeric" value="'+(k.precio?moneyFmt(k.precio):'')+'"/></div><div>'+lab+'Cervezas que trae</div><input class="inp" id="pet-tam" type="number" inputmode="numeric" min="1" max="200" value="'+k.tam+'"/></div></div>'
      +lab+'¿Qué cervezas entran? Si marca varias, el mesero escoge cuántas de cada una.</div>'
      +'<div style="max-height:34vh;overflow-y:auto;border:1px solid var(--border);border-radius:10px;padding:4px 10px">'+(cs.length?cs.map(function(p){return '<label style="display:flex;gap:9px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);font-size:13px;cursor:pointer"><input type="checkbox" class="pet-ch" value="'+p.id+'"'+(petTiene(k,p)?' checked':'')+' style="width:18px;height:18px"/><span style="flex:1">'+(p.emoji||'🍺')+' '+esc(p.nombre)+'</span><span style="color:var(--muted);font-size:11px">'+fmt(p.precio||0)+'</span></label>';}).join(''):'<div style="color:var(--muted);padding:12px">No hay cervezas en la carta.</div>')+'</div>'
      +'<button class="btn btn-green btn-full" style="margin-top:12px" onclick="petGuardar()">💾 Guardar</button>'
      +(k.nuevo?'':'<button class="btn btn-full" style="margin-top:8px;color:#ef4444" onclick="petBorrar()">🗑️ Quitar este petaco</button>')
      +'<button class="btn btn-full" style="margin-top:8px" onclick="petAdmin()">Volver</button>');
  };
  window.petGuardar=function(){
    if(!puede()||!_ed)return;
    var nom=document.getElementById('pet-nom').value.trim(),pre=moneyVal('pet-pre'),tam=parseInt(document.getElementById('pet-tam').value)||0;
    var ids=[].slice.call(document.querySelectorAll('.pet-ch')).filter(function(x){return x.checked;}).map(function(x){return x.value;});
    if(!nom){alert('Escriba el nombre del petaco.');return;}
    if(!(pre>0)){alert('Escriba el precio del petaco.');return;}
    if(tam<1||tam>200){alert('La cantidad de cervezas debe estar entre 1 y 200.');return;}
    if(!ids.length){alert('Marque al menos una cerveza.');return;}
    var k={id:_ed.id,nombre:nom,precio:pre,tam:tam,on:_ed.on!==false,busca:'',prods:ids},l=petacos.slice(),i=l.findIndex(function(x){return String(x.id)===String(k.id);});
    if(i>=0)l[i]=k;else l.push(k);
    guardar(l,'📦 Petaco '+esc(nom)+' guardado a '+fmt(pre));
  };
  window.petBorrar=function(){if(!puede()||!_ed||!confirm('¿Quitar el petaco '+_ed.nombre+'? Las ventas anteriores no cambian.'))return;var id=_ed.id;guardar(petacos.filter(function(x){return String(x.id)!==String(id);}),'Petaco quitado');};

  var t=setInterval(function(){
    var d=getDb();if(!d)return;clearInterval(t);
    d.ref('config/petacos').on('value',function(s){
      petacos=petLeer(s.val());
      var m=document.getElementById('modal2');
      if(usuarioActivo&&!(m&&m.style.display==='flex')){try{render();if(typeof _cmd!=='undefined'&&_cmd.abierta)window.cmdPintar();}catch(e){}}
    },function(){});
  },800);
})();
