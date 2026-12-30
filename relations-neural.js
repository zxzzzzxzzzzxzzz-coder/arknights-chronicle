(() => {
  'use strict';
  const kinds={family:['Родство','#e8a4c4'],ally:['Соратники','#75c6d9'],mentor:['Наставничество','#90d5af'],contact:['Знакомство','#b4b2d8'],conflict:['Конфликт','#f08a77'],recon:['Реконверсия','#e8c16c'],continuity:['Одна личность','#f3e4ae']};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const GOLDEN=Math.PI*(3-Math.sqrt(5));
  const color=n=>n.game==='endfield'?'#e1ba70':'#7ebbd7';
  const hash=s=>{let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0)/4294967296};
  const safeURL=s=>{try{let u=new URL(s);return u.protocol==='https:'||u.protocol==='http:'?u.href:''}catch{return ''}};
  const portraitOf=c=>safeURL(c.thumb)||safeURL(c.stages?.[0]?.art)||(/^[^/\\?]+\.png$/.test(c.stages?.[0]?.art||'')?'https://raw.githubusercontent.com/fexli/ArknightsResource/main/charpack/'+encodeURIComponent(c.stages[0].art):'');
  let cataloguePromise=null;
  function catalogue(){
    if(!cataloguePromise)cataloguePromise=Promise.all(['characters.json?v=1','endfield-characters.json?v=2'].map(async u=>{let r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status);return r.json()})).then(([ak,ef])=>[...ak.map(c=>({...c,game:'arknights'})),...ef.map(c=>({...c,game:'endfield'}))]).catch(e=>{cataloguePromise=null;throw e});
    return cataloguePromise;
  }
  function layout(nodes,edges){
    // Deterministic spring relaxation of verified components only. Untested characters have no edges.
    const linked=nodes.filter(n=>n.links.length),isolated=nodes.filter(n=>!n.links.length), groupNames=[...new Set(linked.map(n=>n.group||'Другие'))];
    const byId=new Map(nodes.map(n=>[n.id,n]));
    let hubs=groupNames.map((g,i)=>{const a=i*GOLDEN;const r=i===0?0:340+Math.sqrt(i)*220;return {g,x:Math.cos(a)*r,y:Math.sin(a)*r*.85}});
    const hubMap=new Map(hubs.map(h=>[h.g,h]));
    const count=new Map();
    linked.forEach(n=>{const h=hubMap.get(n.group||'Другие'),i=count.get(h.g)||0;count.set(h.g,i+1);const a=i*GOLDEN+hash(n.id)*.7,r=65+Math.sqrt(i)*96;n.x=h.x+Math.cos(a)*r;n.y=h.y+Math.sin(a)*r;n.homeX=h.x;n.homeY=h.y;});
    for(let iter=0;iter<100;iter++){
      const delta=linked.map(n=>({x:(n.homeX-n.x)*.012,y:(n.homeY-n.y)*.012}));
      for(let i=0;i<linked.length;i++){let a=linked[i];for(let j=i+1;j<linked.length;j++){let b=linked[j],dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;if(d2>270*270)continue;if(d2<1){dx=.5;dy=1;d2=1.25}let d=Math.sqrt(d2),f=(d<104?(104-d)*.27:Math.max(0,170-d)*.023)/d;delta[i].x-=dx*f;delta[i].y-=dy*f;delta[j].x+=dx*f;delta[j].y+=dy*f;}}
      for(const e of edges){let a=byId.get(e.a),b=byId.get(e.b);if(!a||!b)continue;let dx=b.x-a.x,dy=b.y-a.y,d=Math.max(.5,Math.hypot(dx,dy)),stretch=Math.max(-90,Math.min(250,d-170))*.030/d;delta[a.li].x+=dx*stretch;delta[a.li].y+=dy*stretch;delta[b.li].x-=dx*stretch;delta[b.li].y-=dy*stretch}
      linked.forEach((n,i)=>{n.x+=Math.max(-25,Math.min(25,delta[i].x));n.y+=Math.max(-25,Math.min(25,delta[i].y))})
    }
    // Final collision-only relaxation so dense family clusters cannot overlap portraits.
    for(let iter=0;iter<100;iter++){let moved=0;const cells=new Map();const key=(x,y)=>x+','+y;for(let i=0;i<linked.length;i++){const a=linked[i],k=key(Math.floor(a.x/84),Math.floor(a.y/84));if(!cells.has(k))cells.set(k,[]);cells.get(k).push(i)}for(let i=0;i<linked.length;i++){const a=linked[i],gx=Math.floor(a.x/84),gy=Math.floor(a.y/84);for(let cx=gx-1;cx<=gx+1;cx++)for(let cy=gy-1;cy<=gy+1;cy++)for(const j of cells.get(key(cx,cy))||[]){if(j<=i)continue;const b=linked[j];let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=84)continue;if(d<.001){dx=1;dy=0;d=1}const push=(84-d)*.51/d;a.x-=dx*push;a.y-=dy*push;b.x+=dx*push;b.y+=dy*push;moved++}}if(!moved)break}
    const inner=Math.max(850,...linked.map(n=>Math.hypot(n.x,n.y/.82)))+125;
    // Golden-angle cloud, not affiliation clusters. It introduces no artificial lines.
    isolated.sort((a,b)=>hash(a.id)-hash(b.id)).forEach((n,i)=>{const t=i*GOLDEN+hash(n.id)*.028,r=Math.sqrt(inner*inner+(i+1)*3600), jitter=(hash(n.id+'j')-.5)*18;n.x=(r+jitter)*Math.cos(t);n.y=(r+jitter)*Math.sin(t)*.82});
    return {minX:Math.min(...nodes.map(n=>n.x))-100,maxX:Math.max(...nodes.map(n=>n.x))+100,minY:Math.min(...nodes.map(n=>n.y))-100,maxY:Math.max(...nodes.map(n=>n.y))+100};
  }
  function merge(catalog,graph){
    const map=new Map(),idMap=new Map();
    catalog.forEach(c=>{const key=c.game+':'+c.id;if(map.has(key))return;map.set(key,{id:key,characterId:c.id,name:c.name,ru:c.ru||c.name,game:c.game,portrait:portraitOf(c),url:safeURL(c.url),kind:c.kind,group:'',links:[]})});
    graph.nodes.forEach(g=>{const key=g.game+':'+g.characterId;let n=map.get(key);if(!n){n={id:key,characterId:g.characterId,name:g.name,ru:g.ru||g.name,game:g.game,portrait:safeURL(g.portrait),url:safeURL(g.url),links:[]};map.set(key,n)}Object.assign(n,{ru:g.ru||n.ru,name:n.name||g.name,group:g.group||'',portrait:n.portrait||safeURL(g.portrait),url:n.url||safeURL(g.url)});idMap.set(g.id,key)});
    const edges=graph.edges.map(e=>({...e,a:idMap.get(e.a),b:idMap.get(e.b)})).filter(e=>e.a&&e.b&&e.a!==e.b&&map.has(e.a)&&map.has(e.b)&&kinds[e.type]);
    edges.forEach(e=>{map.get(e.a).links.push(e);map.get(e.b).links.push(e)});
    const nodes=[...map.values()];nodes.filter(n=>n.links.length).forEach((n,i)=>n.li=i);
    return {nodes,edges,map,bounds:layout(nodes,edges)};
  }
  window.mountNeuralRelations=async function(container,graphData){
    if(!container||!graphData?.nodes||!graphData?.edges)return null;
    if(container._neuralMounted)return container._neuralMounted;
    const mountPromise=(async()=>{
      container.classList.add('neural-shell');
      container.innerHTML='<p class="neural-loading">Загрузка полного каталога и расчёт карты…</p>';
      let catalog;
      try{catalog=await catalogue()}catch(e){container.innerHTML='<p class="neural-loading">Не удалось загрузить каталог. <button class="neural-retry" type="button">Повторить</button></p>';container._neuralMounted=null;container.querySelector('button').onclick=()=>window.mountNeuralRelations(container,graphData);return null}
      const {nodes,edges,map,bounds}=merge(catalog,graphData), linkedCount=nodes.filter(n=>n.links.length).length,unlinked=nodes.length-linkedCount;
      container.innerHTML=`<div class="neural-header"><div><div class="neural-kicker">PRTS / NEURAL MAP</div><h2>Сеть персонажей</h2><p>${nodes.length} персонажей · ${edges.length} сюжетных связей · ${unlinked} без описанных связей</p></div><div class="neural-controls"><label>Поиск<input class="neural-search" type="search" placeholder="Имя или кодовое имя…" autocomplete="off"></label><label>Игра<select class="neural-game"><option value="">Обе игры</option><option value="arknights">Arknights</option><option value="endfield">Endfield</option></select></label><label>Персонажи<select class="neural-filter"><option value="">Все персонажи</option><option value="known">Со связями</option><option value="unknown">Без описанных связей</option></select></label><label>Рёбра<select class="neural-kind"><option value="">Все типы</option>${Object.entries(kinds).map(([v,k])=>`<option value="${v}">${k[0]}</option>`).join('')}</select></label><button class="neural-fit" type="button">Вся сеть</button></div></div><div class="neural-body"><div class="neural-map"><canvas tabindex="0" role="img" aria-label="Облако всех персонажей. Колесо для увеличения, перетаскивание для перемещения. Поиск позволяет выбрать любой портрет."></canvas><div class="neural-results" hidden></div><div class="neural-zoom"><button type="button" class="neural-minus" aria-label="Уменьшить">−</button><output class="neural-scale"></output><button type="button" class="neural-plus" aria-label="Увеличить">+</button></div><div class="neural-hint">Колесо / перетаскивание · клик по узлу · Esc — снять выбор</div></div><aside class="neural-detail" aria-live="polite"></aside></div><div class="neural-footer"><div class="neural-legend"><span><i style="--c:#7ebbd7"></i>Arknights</span><span><i style="--c:#e1ba70"></i>Endfield</span>${Object.values(kinds).map(k=>`<span><b style="--c:${k[1]}"></b>${k[0]}</span>`).join('')}</div><small>Без линий: связь ещё не описана, а не отсутствует в каноне. При приближении раскрываются портреты и имена.</small></div>`;
      const q=s=>container.querySelector(s), canvas=q('canvas'),ctx=canvas.getContext('2d'), shell=q('.neural-map'),search=q('.neural-search'), results=q('.neural-results'),detail=q('.neural-detail');
      let w=1,h=1,dpr=1,z=1,tx=0,ty=0,minZoom=.08,initialized=false,selected=null,hovered=null,drag=null,focusOnly=false,frame=0,game='',filter='',kind='',matches=[],queued=0;
      const imageCache=new Map(), imagePending=new Set();
      function requestFrame(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
      function world(x,y){return {x:(x-tx)/z,y:(y-ty)/z}}
      function fit(){if(w<5||h<5)return;const sw=bounds.maxX-bounds.minX,sh=bounds.maxY-bounds.minY;z=Math.min((w-48)/sw,(h-48)/sh,.95);z=Math.max(.025,z);minZoom=z*.55;tx=w/2-(bounds.minX+bounds.maxX)/2*z;ty=h/2-(bounds.minY+bounds.maxY)/2*z;requestFrame()}
      function center(n,zoom=true){if(!n)return;if(zoom)z=Math.max(z,.8);tx=w/2-n.x*z;ty=h/2-n.y*z;requestFrame()}
      function zoomAt(f,cx=w/2,cy=h/2){let newZ=Math.max(minZoom,Math.min(2.4,z*f));tx=cx-(cx-tx)*newZ/z;ty=cy-(cy-ty)*newZ/z;z=newZ;requestFrame()}
      function active(n){return (!game||n.game===game)&&(!filter||(filter==='known'?n.links.length>0:n.links.length===0))}
      function selectedNeighbors(){return new Set(selected?[selected,...map.get(selected).links.map(e=>e.a===selected?e.b:e.a)]:[])}
      function visibleNodes(neighbors){return nodes.filter(n=>active(n)&&(!focusOnly||!selected||neighbors.has(n.id)))}
      function loadThumb(n){
        if(!n.portrait||imageCache.has(n.portrait)||imagePending.has(n.portrait)||queued>=8)return;
        imagePending.add(n.portrait);queued++;const im=new Image();im.decoding='async';const finish=ok=>{queued--;imagePending.delete(n.portrait);imageCache.set(n.portrait,ok?im:null);requestFrame()};im.onload=()=>finish(true);im.onerror=()=>finish(false);im.src=n.portrait;
      }
      function draw(){
        ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
        let neighbors=selectedNeighbors(),visible=visibleNodes(neighbors),visibleMap=new Set(visible.map(n=>n.id));
        const activeEdges=edges.filter(e=>visibleMap.has(e.a)&&visibleMap.has(e.b)&&(!kind||kind===e.type)&&(!focusOnly||!selected||e.a===selected||e.b===selected));
        const backdrop=ctx.createRadialGradient(w*.50,h*.50,0,w*.5,h*.5,Math.max(w,h)*.75);backdrop.addColorStop(0,'rgba(63,80,89,.15)');backdrop.addColorStop(1,'rgba(0,0,0,.2)');ctx.fillStyle=backdrop;ctx.fillRect(0,0,w,h);
        for(const e of activeEdges){const a=map.get(e.a),b=map.get(e.b),x1=tx+a.x*z,y1=ty+a.y*z,x2=tx+b.x*z,y2=ty+b.y*z;if(Math.max(x1,x2)<-20||Math.min(x1,x2)>w+20||Math.max(y1,y2)<-20||Math.min(y1,y2)>h+20)continue;const hot=selected===e.a||selected===e.b,dim=selected&&!hot;ctx.globalAlpha=hot?.95:dim?.075:.45;ctx.strokeStyle=kinds[e.type][1];ctx.lineWidth=hot?2.2:Math.max(.7,Math.min(1.7,z*2.7));ctx.setLineDash(e.type==='recon'?[5,4]:[]);ctx.beginPath();const dx=x2-x1,dy=y2-y1;const curve=.13*(hash(e.a+e.b)>.5?1:-1);ctx.moveTo(x1,y1);ctx.quadraticCurveTo((x1+x2)/2-dy*curve,(y1+y2)/2+dx*curve,x2,y2);ctx.stroke()}
        ctx.setLineDash([]);
        // Full overview always draws every node as an identifiable dot. Portraits & labels are drawn only when readable.
        const sorted=visible.slice().sort((a,b)=>Number(a.id===selected)-Number(b.id===selected)||Number(a.id===hovered)-Number(b.id===hovered));
        for(const n of sorted){
          const x=tx+n.x*z,y=ty+n.y*z,hot=n.id===selected,hover=n.id===hovered,related=neighbors.has(n.id),known=n.links.length>0;
          const r=Math.max(2.0,Math.min(68,(known?35:28)*z));if(x+r<-50||y+r<-50||x-r>w+50||y-r>h+50)continue;
          ctx.globalAlpha=selected&&!related&&!hover?.19:known?1:.72;
          ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=known?'#272f36':color(n);ctx.fill();
          if(r>=8){ctx.fillStyle='#24282c';ctx.fill();let im=imageCache.get(n.portrait);if(im&&r>=10){ctx.save();ctx.clip();const iw=im.naturalWidth||1,ih=im.naturalHeight||1,scale=Math.max(r*2/iw,r*2/ih);ctx.drawImage(im,x-iw*scale/2,y-r,iw*scale,ih*scale);ctx.restore()}else if(r>=13){loadThumb(n);ctx.font=`600 ${Math.max(9,r*.65)}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color(n);ctx.fillText(n.name.slice(0,2).toUpperCase(),x,y)}}
          if(known||r>=6||hot||hover){ctx.strokeStyle=hot||hover?'#fff':color(n);ctx.lineWidth=hot?2.8:known?1.15:.7;ctx.stroke()}
          if(hot||hover){ctx.globalAlpha=.65;ctx.beginPath();ctx.arc(x,y,r+4,0,Math.PI*2);ctx.strokeStyle=color(n);ctx.lineWidth=2;ctx.stroke()}
          if((z>=.65&&r>=13)||hot||hover){const label=n.ru, fs=hot?14:Math.min(13,Math.max(10,11*z));ctx.globalAlpha=selected&&!related&&!hover?.20:1;ctx.font=`600 ${fs}px system-ui`;ctx.textAlign='center';ctx.textBaseline='top';ctx.lineWidth=3.5;ctx.strokeStyle='#101317';ctx.fillStyle='#ecedf1';ctx.strokeText(label,x,y+r+5);ctx.fillText(label,x,y+r+5)}
        }
        ctx.globalAlpha=1;q('.neural-scale').textContent=Math.round(z*100)+'%';
      }
      function eventPoint(ev){const r=canvas.getBoundingClientRect();return {x:ev.clientX-r.left,y:ev.clientY-r.top}}
      function hit(p){let best=null,dist=Infinity;const neighbors=selectedNeighbors();for(const n of visibleNodes(neighbors)){let x=tx+n.x*z,y=ty+n.y*z,r=Math.max(6,Math.min(70,(n.links.length?35:28)*z)+4),d=Math.hypot(x-p.x,y-p.y);if(d<=r&&d<dist){best=n;dist=d}}return best}
      function defaultDetail(){detail.innerHTML='<div class="neural-kicker">PRTS / ИНДЕКС</div><h3>Все персонажи на одной карте</h3><p>Цвет окружности обозначает игру. Линии показывают только подтверждённые сюжетные отношения. Портрет без линий включён в каталог, но его связи пока не описаны.</p><div class="neural-note">Нажмите на персонажа или найдите его по имени. Чтобы прочесть конкретную связь, выберите один из её узлов.</div><button type="button" class="neural-home">Вся сеть</button>';q('.neural-home').onclick=fit}
      function select(n,move=false){selected=n?.id||null;if(!n){focusOnly=false;defaultDetail();requestFrame();return}const links=n.links;
        detail.innerHTML=`<div class="neural-detailtop"><span>${n.game==='endfield'?'ENDFIELD':'ARKNIGHTS'} // ДОСЬЕ</span><button type="button" class="neural-clear" aria-label="Снять выбор">×</button></div><div class="neural-profile">${n.portrait?`<img alt="" src="${esc(n.portrait)}">`:''}<div><h3>${esc(n.ru)}</h3><p>${esc(n.name)} · ${links.length} связей</p></div></div><div class="neural-actions"><button type="button" class="neural-dossier">Открыть досье ↗</button>${n.url?`<a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">Wiki ↗</a>`:''}</div>${links.length?`<label class="neural-near"><input type="checkbox" ${focusOnly?'checked':''}> Только окружение</label><div class="neural-links">${links.map(e=>{const other=map.get(e.a===n.id?e.b:e.a);return `<article style="--c:${kinds[e.type][1]}"><button class="neural-related" type="button" data-id="${esc(other.id)}"><span>${esc(other.ru)}</span><strong>${esc(e.label)}</strong></button><p>${esc(e.description)}</p><a href="${esc(safeURL(e.source))}" target="_blank" rel="noopener noreferrer">Источник: Wiki ↗</a></article>`}).join('')}</div>`:'<div class="neural-note">Для этого персонажа пока нет отдельно подтверждённых связей в базе. Это не значит, что у него нет знакомых по сюжету.</div>'}`;
        detail.querySelector('img')?.addEventListener('error',e=>e.currentTarget.remove());
        q('.neural-clear').onclick=()=>select(null);q('.neural-dossier').onclick=()=>{if(typeof window.chronicleCharacter==='function')window.chronicleCharacter(n.characterId);else if(n.url)window.open(n.url,'_blank','noopener')};
        q('.neural-near input')?.addEventListener('change',ev=>{focusOnly=ev.target.checked;requestFrame()});detail.querySelectorAll('.neural-related').forEach(b=>b.onclick=()=>{game='';q('.neural-game').value='';filter='';q('.neural-filter').value='';select(map.get(b.dataset.id),true)});
        if(move)center(n);requestFrame();
      }
      function choose(n){search.value='';results.hidden=true;game='';q('.neural-game').value='';filter='';q('.neural-filter').value='';focusOnly=false;select(n,true)}
      const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ё/g,'е');
      function find(){const term=norm(search.value.trim());results.hidden=!term;if(!term)return;
        matches=nodes.filter(n=>norm(n.name+' '+n.ru).includes(term)).sort((a,b)=>Number(!norm(a.ru).startsWith(term)&&!norm(a.name).startsWith(term))-Number(!norm(b.ru).startsWith(term)&&!norm(b.name).startsWith(term))||a.ru.localeCompare(b.ru,'ru')).slice(0,25);
        results.innerHTML=matches.length?matches.map((n,i)=>`<button type="button" data-index="${i}"><span>${esc(n.ru)}${n.ru!==n.name?`<small> · ${esc(n.name)}</small>`:''}</span><small>${n.game==='endfield'?'EF':'AK'} · ${n.links.length} св.</small></button>`).join(''):'<p>Совпадений нет.</p>';
        results.querySelectorAll('button').forEach(b=>b.onclick=()=>choose(matches[Number(b.dataset.index)]))
      }
      search.addEventListener('input',find);search.addEventListener('keydown',e=>{if(e.key==='Escape'){search.value='';results.hidden=true}if(e.key==='Enter'&&matches.length){choose(matches[0]);e.preventDefault()}});
      q('.neural-game').onchange=e=>{game=e.target.value;if(selected&&!active(map.get(selected)))select(null);requestFrame()};q('.neural-filter').onchange=e=>{filter=e.target.value;if(selected&&!active(map.get(selected)))select(null);requestFrame()};q('.neural-kind').onchange=e=>{kind=e.target.value;requestFrame()};
      q('.neural-fit').onclick=()=>{select(null);game=filter=kind='';q('.neural-game').value=q('.neural-filter').value=q('.neural-kind').value='';fit()};q('.neural-plus').onclick=()=>zoomAt(1.35);q('.neural-minus').onclick=()=>zoomAt(1/1.35);
      canvas.addEventListener('wheel',e=>{e.preventDefault();const p=eventPoint(e);zoomAt(Math.exp(-e.deltaY*.0015),p.x,p.y)},{passive:false});
      canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType!=='touch')return;e.preventDefault();canvas.focus({preventScroll:true});const p=eventPoint(e);drag={id:e.pointerId,x:p.x,y:p.y,tx,ty,moved:false};canvas.setPointerCapture(e.pointerId);shell.classList.add('neural-drag')});
      canvas.addEventListener('pointermove',e=>{const p=eventPoint(e);if(drag?.id===e.pointerId){const dx=p.x-drag.x,dy=p.y-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){tx=drag.tx+dx;ty=drag.ty+dy;requestFrame()}}else{let n=hit(p);if((n?.id||null)!==hovered){hovered=n?.id||null;canvas.style.cursor=n?'pointer':'grab';requestFrame()}}});
      canvas.addEventListener('pointerleave',()=>{if(!drag){hovered=null;requestFrame()}});
      function end(e,cancel=false){if(drag?.id!==e.pointerId)return;const was=drag;drag=null;shell.classList.remove('neural-drag');if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);if(!cancel&&!was.moved){let n=hit(eventPoint(e));select(n||null)}}
      canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));
      canvas.addEventListener('keydown',e=>{const step=70;if(e.key==='Escape')select(null);else if(e.key==='+'||e.key==='=')zoomAt(1.25);else if(e.key==='-')zoomAt(.8);else if(e.key==='ArrowLeft')tx+=step;else if(e.key==='ArrowRight')tx-=step;else if(e.key==='ArrowUp')ty+=step;else if(e.key==='ArrowDown')ty-=step;else if(e.key==='Home')fit();else return;e.preventDefault();requestFrame()});
      const ro=new ResizeObserver(()=>{let ww=shell.clientWidth,hh=shell.clientHeight;if(!ww||!hh)return;let oldX=(w/2-tx)/z,oldY=(h/2-ty)/z;w=ww;h=hh;dpr=Math.min(2,window.devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);if(!initialized){initialized=true;fit()}else{tx=w/2-oldX*z;ty=h/2-oldY*z;requestFrame()}});ro.observe(shell);
      defaultDetail();requestFrame();
      container.dataset.neuralCount=nodes.length;container.dataset.neuralEdges=edges.length;
      return {fit,select:id=>select(map.get(id)||nodes.find(n=>n.characterId===id),true),nodes:nodes.length,edges:edges.length,destroy(){ro.disconnect();cancelAnimationFrame(frame);container._neuralMounted=null;container.innerHTML=''}};
    })();
    container._neuralMounted=mountPromise;return mountPromise;
  };
  // Export pure data merge/layout for local validation without a browser.
  window.neuralRelationsModel=merge;
})();
