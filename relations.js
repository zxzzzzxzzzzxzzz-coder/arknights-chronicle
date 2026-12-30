(() => {
  'use strict';
  const kinds = {family:['Родство','#e8a4c4'],ally:['Соратники','#75c6d9'],mentor:['Наставничество','#90d5af'],contact:['Знакомство','#b4b2d8'],conflict:['Конфликт','#f08a77'],recon:['Реконверсия','#e8c16c'],continuity:['Одна личность','#f3e4ae']};
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const svgNS='http://www.w3.org/2000/svg';
  function mount(root,data){
    const nodes=data.nodes, edges=data.edges, byId=new Map(nodes.map(n=>[n.id,n]));
    const regions=data.groups.map((g,i)=>{const members=nodes.filter(n=>n.group===g), cols=Math.min(5,Math.max(3,Math.ceil(Math.sqrt(members.length)))),rows=Math.ceil(members.length/cols);return {g,i,members,cols,rows,w:cols*166+28,h:rows*160+50}});
    const gridCols=4, cellW=Math.max(...regions.map(r=>r.w))+80;
    let nextY=65;
    for(let i=0;i<regions.length;i+=gridCols){const chunk=regions.slice(i,i+gridCols);chunk.forEach((r,j)=>{r.x=65+j*cellW+(cellW-r.w-80)/2;r.y=nextY});nextY+=Math.max(...chunk.map(r=>r.h))+105}
    const W=65+Math.min(gridCols,regions.length)*cellW,H=nextY-40;
    root.innerHTML=`<div class="rel-head"><div><div class="rel-kicker">人物関係 // PERSONAL NETWORK</div><h2>Карта связей</h2><p>Сюжетные отношения · ${nodes.length} персонажей · ${edges.length} связей · спойлеры</p></div><div class="rel-buttons"><label>Поиск <input type="search" class="rel-search" placeholder="Имя персонажа…" autocomplete="off"></label><label>Игра<select class="rel-game"><option value="">Обе игры</option><option value="arknights">Arknights</option><option value="endfield">Endfield</option></select></label><label>Связь<select class="rel-kind"><option value="">Все связи</option>${Object.entries(kinds).map(([v,k])=>`<option value="${v}">${k[0]}</option>`).join('')}</select></label><label>Область<select class="rel-regionselect"><option value="">Вся карта</option>${regions.map(r=>`<option value="${r.i}">${esc(r.g)}</option>`).join('')}</select></label><button class="rel-fit" type="button">Обзор</button></div></div><div class="rel-grid"><div class="rel-map" tabindex="0" aria-label="Интерактивная карта. Перетаскивайте мышью, колесо меняет масштаб"><div class="rel-world"><svg class="rel-lines" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg><div class="rel-groups"></div><div class="rel-nodes"></div></div><div class="rel-zoom"><button type="button" class="rel-minus" aria-label="Уменьшить">−</button><output class="rel-scale">100%</output><button type="button" class="rel-plus" aria-label="Увеличить">+</button></div><div class="rel-tip">Колесо — масштаб · перетаскивание — обзор</div><div class="rel-results" hidden></div></div><aside class="rel-detail" aria-live="polite"></aside></div><div class="rel-bottom"><div class="rel-legend">${Object.entries(kinds).map(([v,k])=>`<span><i style="--edge:${k[1]}"></i>${k[0]}</span>`).join('')}</div><small>Пунктир: информационная преемственность, не знакомство. Каталог связей пополняется; отсутствие линии не означает отсутствие знакомства.</small></div>`;
    const q=s=>root.querySelector(s), map=q('.rel-map'),world=q('.rel-world'),svg=q('.rel-lines'), nodeLayer=q('.rel-nodes'), groupLayer=q('.rel-groups'), detail=q('.rel-detail'), search=q('.rel-search'),res=q('.rel-results');
    world.style.width=W+'px';world.style.height=H+'px';
    const positions=new Map();
    regions.forEach(({g,i,members,x,y,cols,w,h})=>{
      const group=document.createElement('div');group.className='rel-region';Object.assign(group.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});group.innerHTML=`<b>${String(i+1).padStart(2,'0')} / ${esc(g)}</b>`;groupLayer.append(group);
      members.forEach((n,i)=>positions.set(n.id,{x:x+100+(i%cols)*166,y:y+118+Math.floor(i/cols)*160}));
    });
    let selected=null,focusOnly=false,x=0,y=0,z=.7,drag=null,panFrame=0,suppressMapClick=false,clearClickTimer=0;
    const nodeEls=new Map(),edgeEls=[];
    edges.forEach(e=>{
      const a=positions.get(e.a),b=positions.get(e.b);if(!a||!b)return;
      const path=document.createElementNS(svgNS,'line');
      Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:kinds[e.type][1]}).forEach(([k,v])=>path.setAttribute(k,v));path.classList.add('rel-edge');if(e.type==='recon')path.classList.add('rel-dotted');
      svg.append(path);edgeEls.push([e,path]);
    });
    nodes.forEach(n=>{
      const pos=positions.get(n.id);if(!pos)return;
      const el=document.createElement('button');el.type='button';el.className='rel-node';el.style.left=pos.x+'px';el.style.top=pos.y+'px';el.dataset.game=n.game;el.dataset.relId=n.id;el.title=n.name;el.setAttribute('aria-label',n.ru+' — '+n.name);
      el.innerHTML=`<span class="rel-face"><span>${esc(n.name.slice(0,2).toUpperCase())}</span>${n.portrait?`<img loading="lazy" decoding="async" alt="" src="${esc(n.portrait)}">`:''}</span><b>${esc(n.ru)}</b>${n.ru!==n.name?`<small>${esc(n.name)}</small>`:''}`;
      el.querySelector('img')?.addEventListener('error',ev=>ev.currentTarget.remove());
      el.addEventListener('click',()=>select(n.id));nodeLayer.append(el);nodeEls.set(n.id,el);
    });
    function updateTransform(){world.style.transform=`translate(${x}px,${y}px) scale(${z})`;q('.rel-scale').textContent=Math.round(z*100)+'%'}
    function fit(){const w=map.clientWidth,h=map.clientHeight;if(!w||!h)return;z=Math.min((w-32)/W,(h-32)/H,1);z=Math.max(.08,z);x=(w-W*z)/2;y=(h-H*z)/2;updateTransform()}
    function center(id,zoom=true){const p=positions.get(id);if(!p)return;if(zoom)z=Math.max(z,.8);x=map.clientWidth/2-p.x*z;y=map.clientHeight/2-p.y*z;updateTransform()}
    function zoomAt(f,cx=map.clientWidth/2,cy=map.clientHeight/2){let newZ=Math.max(.08,Math.min(2.2,z*f));x=cx-(cx-x)*newZ/z;y=cy-(cy-y)*newZ/z;z=newZ;updateTransform()}
    function related(id){return edges.filter(e=>e.a===id||e.b===id)}
    function activeNodes(){
      const game=q('.rel-game').value,kind=q('.rel-kind').value,active=new Set();
      edges.forEach(e=>{if((!kind||e.type===kind)&&(!game||byId.get(e.a).game===game||byId.get(e.b).game===game)){active.add(e.a);active.add(e.b);}});
      return active;
    }
    function refresh(){
      const allowed=activeNodes(), neighbors=new Set(selected?[selected,...related(selected).map(e=>e.a===selected?e.b:e.a)]:[]);
      let game=q('.rel-game').value,kind=q('.rel-kind').value;
      nodeEls.forEach((el,id)=>{let show=allowed.has(id)&&(!focusOnly||!selected||neighbors.has(id));el.classList.toggle('rel-off',!show);el.classList.toggle('rel-selected',id===selected);el.classList.toggle('rel-muted',!!selected&&!neighbors.has(id));});
      edgeEls.forEach(([e,el])=>{let show=(!kind||e.type===kind)&&(!game||byId.get(e.a).game===game||byId.get(e.b).game===game)&&(!focusOnly||!selected||e.a===selected||e.b===selected);el.classList.toggle('rel-off',!show);el.classList.toggle('rel-highlight',selected===e.a||selected===e.b);el.classList.toggle('rel-muted',!!selected&&selected!==e.a&&selected!==e.b)});
    }
    function defaultDetail(){detail.innerHTML='<div class="rel-kicker">01 // АРХИВ</div><h3>Выберите персонажа</h3><p>Нажмите на портрет, чтобы увидеть его связи: степень родства, общие события, конфликты и подтверждённые сюжетные источники.</p><div class="rel-note">Группы — только тематические области. Линии проведены между персонажами, чьи отношения подтверждены отдельно.</div><button class="rel-full" type="button">Показать всю карту</button>';detail.querySelector('button').addEventListener('click',fit)}
    function clearSelection(){selected=null;focusOnly=false;defaultDetail();refresh()}
    function select(id,move=false){const n=byId.get(id);if(!n)return;selected=id;
      const r=related(id);detail.innerHTML=`<div class="rel-detailtop"><span>${n.game==='endfield'?'ENDFIELD':'ARKNIGHTS'} // ДОСЬЕ</span><button type="button" class="rel-close" aria-label="Снять выбор">×</button></div><h3>${esc(n.ru)}</h3><p>${esc(n.name)} · ${esc(n.group)} · ${r.length} связей</p><a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">Досье в Wiki ↗</a><label class="rel-near"><input type="checkbox" ${focusOnly?'checked':''}> Только окружение</label><div class="rel-linklist">${r.map(e=>{const other=byId.get(e.a===id?e.b:e.a);return `<article style="--edge:${kinds[e.type][1]}"><button class="rel-personlink" type="button" data-id="${esc(other.id)}"><span>${esc(other.ru)}</span><strong>${esc(e.label)}</strong></button><p>${esc(e.description)}</p><a href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">Источник: Wiki ↗</a></article>`}).join('')}</div>`;
      detail.querySelector('.rel-close').addEventListener('click',clearSelection);
      detail.querySelector('.rel-near input').addEventListener('change',ev=>{focusOnly=ev.target.checked;refresh()});
      detail.querySelectorAll('.rel-personlink').forEach(b=>b.addEventListener('click',()=>select(b.dataset.id,true)));
      if(move)center(id);refresh();
    }
    function showResults(){let s=search.value.toLowerCase().trim();res.hidden=!s;if(!s)return;let matches=nodes.filter(n=>(n.name+' '+n.ru).toLowerCase().includes(s)).slice(0,15);
      res.innerHTML=matches.length?matches.map(n=>`<button type="button" data-id="${esc(n.id)}">${esc(n.ru)} <small>${esc(n.game==='endfield'?'Endfield':'Arknights')}</small></button>`).join(''):'<p>В текущей карте совпадений нет.</p>';
      res.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.id;q('.rel-game').value='';q('.rel-kind').value='';search.value='';res.hidden=true;select(id,true)}));
    }
    search.addEventListener('input',showResults);search.addEventListener('keydown',e=>{if(e.key==='Escape'){search.value='';res.hidden=true}if(e.key==='Enter'){res.querySelector('button')?.click();e.preventDefault()}});
    q('.rel-game').addEventListener('change',refresh);q('.rel-kind').addEventListener('change',refresh);
    const regionSelect=q('.rel-regionselect');
    regionSelect.addEventListener('change',()=>{if(regionSelect.value===''){fit();return}const r=regions[+regionSelect.value];if(!r)return;z=Math.min(1.3,Math.max(.08,Math.min((map.clientWidth-35)/r.w,(map.clientHeight-35)/r.h)));x=map.clientWidth/2-(r.x+r.w/2)*z;y=map.clientHeight/2-(r.y+r.h/2)*z;updateTransform()});
    q('.rel-fit').addEventListener('click',()=>{selected=null;focusOnly=false;regionSelect.value='';defaultDetail();refresh();fit()});q('.rel-plus').addEventListener('click',()=>zoomAt(1.25));q('.rel-minus').addEventListener('click',()=>zoomAt(.8));
    map.addEventListener('wheel',ev=>{ev.preventDefault();const r=map.getBoundingClientRect();zoomAt(Math.exp(-ev.deltaY*.0012),ev.clientX-r.left,ev.clientY-r.top)},{passive:false});
    function schedulePan(){if(!panFrame)panFrame=requestAnimationFrame(()=>{panFrame=0;updateTransform()})}
    const isMapControl=t=>t.closest('.rel-zoom,.rel-results,input,select,a,textarea');
    map.addEventListener('pointerdown',ev=>{if(ev.button!==0||isMapControl(ev.target))return;clearTimeout(clearClickTimer);suppressMapClick=false;drag={id:ev.pointerId,sx:ev.clientX,sy:ev.clientY,x,y,moved:false,node:!!ev.target.closest('.rel-node')};if(!drag.node)ev.preventDefault()});
    function movePan(ev){if(!drag||drag.id!==ev.pointerId)return;const dx=ev.clientX-drag.sx,dy=ev.clientY-drag.sy;if(!drag.moved&&Math.hypot(dx,dy)>=5){drag.moved=true;map.classList.add('rel-drag');try{map.setPointerCapture(ev.pointerId)}catch(_){}}if(!drag.moved)return;ev.preventDefault();x=drag.x+dx;y=drag.y+dy;schedulePan()}
    function endDrag(ev){if(!drag||drag.id!==ev.pointerId)return;const d=drag;drag=null;map.classList.remove('rel-drag');if(d.moved){if(panFrame){cancelAnimationFrame(panFrame);panFrame=0}updateTransform();suppressMapClick=true;clearTimeout(clearClickTimer);clearClickTimer=setTimeout(()=>suppressMapClick=false,300)}else if(ev.type==='pointerup'&&!d.node){clearSelection();search.value='';res.hidden=true}try{if(map.hasPointerCapture(ev.pointerId))map.releasePointerCapture(ev.pointerId)}catch(_){}}
    window.addEventListener('pointermove',movePan,{passive:false});window.addEventListener('pointerup',endDrag);window.addEventListener('pointercancel',endDrag);map.addEventListener('lostpointercapture',endDrag);
    map.addEventListener('click',ev=>{if(suppressMapClick&&!isMapControl(ev.target)){ev.preventDefault();ev.stopImmediatePropagation();suppressMapClick=false}},true);
    map.addEventListener('dragstart',ev=>{if(!isMapControl(ev.target))ev.preventDefault()});map.addEventListener('selectstart',ev=>{if(!isMapControl(ev.target))ev.preventDefault()});
    map.addEventListener('keydown',e=>{if(e.key==='Escape'){clearSelection();return}if(e.target!==map)return;const d=70;if(e.key==='ArrowLeft')x+=d;else if(e.key==='ArrowRight')x-=d;else if(e.key==='ArrowUp')y+=d;else if(e.key==='ArrowDown')y-=d;else if(e.key==='+')zoomAt(1.2);else if(e.key==='-')zoomAt(.8);else return;e.preventDefault();updateTransform()});
    const ro=new ResizeObserver(()=>{if(!root.hidden&&map.clientWidth&&map.clientHeight){if(!selected){if(regionSelect.value!=='')regionSelect.dispatchEvent(new Event('change'));else fit()}else center(selected,false)}});ro.observe(map);
    defaultDetail();refresh();fit();
  }
  function boot(){const root=document.getElementById('relationsView');if(!root)return;let requested=false;
    const check=async()=>{if(root.hidden||requested)return;requested=true;root.innerHTML='<p class="rel-loading">Загрузка карты связей…</p>';try{const r=await fetch('relationships.json?v=3');if(!r.ok)throw new Error(r.status);const data=await r.json();root.innerHTML='<nav class="rel-modebar" aria-label="Режим карты связей"><button type="button" class="active" data-rel-mode="grouped" aria-pressed="true">▦ &nbsp; Карта по группам</button><button type="button" data-rel-mode="neural" aria-pressed="false">◎ &nbsp; Нейронная сеть · все персонажи</button></nav><div class="rel-mode-pane" id="relGroupedMode"></div><div class="rel-mode-pane" id="relNeuralMode" hidden></div>';const g=root.querySelector('#relGroupedMode'),n=root.querySelector('#relNeuralMode');let neuralPromise=null;mount(g,data);root.querySelectorAll('[data-rel-mode]').forEach(button=>button.onclick=()=>{const neural=button.dataset.relMode==='neural';g.hidden=neural;n.hidden=!neural;root.querySelectorAll('[data-rel-mode]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button))});if(neural&&!neuralPromise){n.innerHTML='<p class="rel-loading">Загрузка всех персонажей…</p>';if(typeof window.mountNeuralRelations!=='function'){n.innerHTML='<p class="rel-loading">Не удалось открыть второй режим. Обновите страницу.</p>';return}neuralPromise=Promise.resolve().then(async()=>{let expanded=data;try{const r=await fetch('relationships-neural-extra.json?v=1');if(r.ok){const extra=await r.json();expanded={...data,nodes:[...data.nodes,...extra.nodes],edges:[...data.edges,...extra.edges]}}}catch(err){console.warn('Дополнительные семейные связи не загрузились',err)}return window.mountNeuralRelations(n,expanded)}).catch(err=>{neuralPromise=null;n.innerHTML='<p class="rel-loading">Не удалось загрузить нейронную сеть. Переключите режим и попробуйте снова.</p>';console.error(err)})}});}catch(e){root.innerHTML='<p class="rel-loading">Не удалось загрузить карту. Обновите страницу.</p>';console.error(e)}};
    new MutationObserver(check).observe(root,{attributes:true,attributeFilter:['hidden']});check();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
