'use strict';
(() => {
  const $ = (s, parent = document) => parent.querySelector(s);
  const $$ = (s, parent = document) => [...parent.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const asset = n => window.ASSET_URLS?.[n] || `assets/${n}.svg`;
  const names = ['首页','选择食品','拆开封条','寻找隐藏线索','时间会说话','做出判断','留下证据','拼出答案','公益结语'];
  const foods = {
    rice: {name:'盒饭', clues:['配送封口已有缺口','订单信息可以追溯来源','储存经历不明，需要核实'], lens:['封口有缺口','核对订单来源','储存经历不明'], storage:'熟制餐食应及时食用；按食品特点妥善保存。', unknown:'这份盒饭的保存温度未经确认，不能仅凭外观判断。', label:'按适宜条件保存仍需关注时间，不能等同于无限保鲜。'},
    tea: {name:'奶茶', clues:['未开封饮品中有疑似异物','订单信息可核对制作时间','含乳饮品的保存要求需核实'], lens:['查看疑似异物','核对制作信息','核实保存要求'], storage:'奶茶按商家提示及时饮用，含乳饮品需关注温度。', unknown:'含乳饮品在不明条件下放置，口感正常也不能证明安全。', label:'按商家要求保存；涉及鲜奶等配料，尤其要留意温度和时间。'},
    chicken: {name:'炸鸡', clues:['包装封口已松脱','订单可核对食品与商家','常温存放经历不明'], lens:['封口已松脱','核对餐品订单','存放经历不明'], storage:'熟制炸鸡也需及时食用，不能靠复炸来保证安全。', unknown:'酥脆与否不能证明安全，保存条件和放置经历同样重要。', label:'按适宜条件保存；加热也不能替代对食品安全的核实。'}
  };
  const state = {page:1,food:'rice',done:new Set(),clues:new Set(),evidence:new Set(),puzzle:new Set(),tear:0,decision:null,final:0,timeMax:0,env:'unknown',sound:false};
  const orders = {
    rice:{id:'A001',dish:'鸡肉蔬菜饭 ×1',shop:'像素便当店',made:'12:00',arrived:'12:00'},
    tea:{id:'A002',dish:'珍珠奶茶 ×1',shop:'健康奶茶店',made:'12:05',arrived:'12:35'},
    chicken:{id:'A003',dish:'酥脆炸鸡 ×1',shop:'健康炸鸡店',made:'12:00',arrived:'12:35'}
  };
  const game = $('#game');
  const scale = () => game.getBoundingClientRect().width / 390;
  let toastTimer, audioContext, holdRAF, holdStartTime = 0, holdActive = false;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const room = w > 600 ? 26 : 0;
    const s = Math.min((w-room)/390, (h-room)/760, w>600?1.08:2);
    $('#viewport').style.width = `${390*s}px`;
    $('#viewport').style.height = `${760*s}px`;
    game.style.transform = `scale(${s})`;
  }
  window.addEventListener('resize',resize); window.visualViewport?.addEventListener('resize',resize); resize();

  function tone(type='tap') {
    if(!state.sound) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if(audioContext.state==='suspended') audioContext.resume().catch(()=>{});
      const o=audioContext.createOscillator(),g=audioContext.createGain();
      const t=audioContext.currentTime;
      o.type='square'; o.frequency.setValueAtTime(type==='win'?660:type==='error'?170:440,t);
      o.frequency.setValueAtTime(type==='win'?990:type==='error'?130:580,t+.06);
      g.gain.setValueAtTime(.025,t);g.gain.exponentialRampToValueAtTime(.001,t+.15);
      o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+.16);
    } catch(_) { /* The experience stays usable when audio is unavailable. */ }
  }
  let musicTimer=null,musicBus=null,musicStep=0,musicNext=0,audioChoice=false;
  const melody=[72,null,76,71,74,null,77,76,72,74,null,76,79,null,77,76,69,null,72,76,71,74,null,72,67,null,71,74,77,76,74,null];
  function musicNote(midi,start,duration,volume,type='sine'){
    const o=audioContext.createOscillator(),g=audioContext.createGain();o.type=type;o.frequency.value=440*Math.pow(2,(midi-69)/12);
    g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(volume,start+.035);g.gain.exponentialRampToValueAtTime(.0001,start+duration);o.connect(g);g.connect(musicBus);o.start(start);o.stop(start+duration+.02);
  }
  function stopMusic(){clearInterval(musicTimer);musicTimer=null;if(musicBus&&audioContext){musicBus.gain.cancelScheduledValues(audioContext.currentTime);musicBus.gain.setTargetAtTime(0,audioContext.currentTime,.04);}}
  function startMusic(){if(!state.sound||document.hidden||musicTimer)return;try{
    audioContext ||= new (window.AudioContext||window.webkitAudioContext)();audioContext.resume().catch(()=>{});musicBus=audioContext.createGain();musicBus.gain.value=.55;musicBus.connect(audioContext.destination);musicNext=audioContext.currentTime+.08;
    const schedule=()=>{while(musicNext<audioContext.currentTime+.25){const n=melody[musicStep%melody.length];if(n!==null)musicNote(n,musicNext,.22,.035,'sine');if(musicStep%8===0){const root=[48,45,53,43][Math.floor(musicStep/8)%4];[root,root+7,root+11].forEach(n=>musicNote(n,musicNext,1.2,.012));}if(musicStep%2===0)musicNote(36,musicNext,.12,.028);musicNext+=.3;musicStep++;}};
    schedule();musicTimer=setInterval(schedule,100);
  }catch(_){}}
  document.addEventListener('visibilitychange',()=>document.hidden?stopMusic():startMusic());
  $('#sound').addEventListener('click',()=>{
    audioChoice=true;state.sound=!state.sound;if(state.sound)startMusic();else stopMusic();
    $('#sound').setAttribute('aria-pressed',String(state.sound));
    $('#sound').setAttribute('aria-label',state.sound?'关闭音乐与音效':'打开音乐与音效');tone();
    toast(state.sound?'音乐已开启 ♪':'音乐已关闭');
  });
  function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),2300);}
  function burst(x=195,y=370) {
    for(let i=0;i<7;i++){
      const p=document.createElement('i');p.style.left=x+'px';p.style.top=y+'px';
      p.style.background=['#ffe48d','#f98ba7','#4ebba5','#c3ade8'][i%4];
      p.style.setProperty('--dx',(Math.random()-.5)*230+'px');p.style.setProperty('--dy',(Math.random()-.7)*190+'px');
      $('#celebration').append(p);setTimeout(()=>p.remove(),950);
    }
  }
  const routes={rice:[3,16,17,6,18,13,5,20],chicken:[14,10,21,11,9,20],tea:[15,12,4,8,9,20]};
  const completedFoods=new Set();let epoch=0;
  function progress(){
    if(state.page<=2){
      $('#journey').innerHTML=names.map((_,i)=>`<i class="${state.done.has(i+1)?'done':''} ${state.page===i+1?'current':''}"></i>`).join('');
      $('#journeyLabel').textContent=`${String(state.page).padStart(2,'0')} / 09 · 0处线索 · 0份证据`;
    }else{const r=routes[state.food];$('#journey').innerHTML=r.map(n=>`<i class="${state.done.has(n)?'done':''} ${state.page===n?'current':''}"></i>`).join('');$('#journeyLabel').textContent=`${foods[state.food].name} · ${state.page===20&&state.done.has(20)?'已完成':('0'+(r.indexOf(state.page)+1))+' / '+String(r.length).padStart(2,'0')}`;}
  }
  function complete(page){state.done.add(page);const b=$(`.next[data-from="${page}"]`);if(b)b.disabled=false;progress();if(page>2)requestAnimationFrame(refreshGuide);}
  function go(page){
    if(holdActive)cancelHold();epoch++;state.page=page;
    $$('.page').forEach(p=>{const active=Number(p.dataset.page)===page;p.hidden=!active;p.classList.toggle('active',active);});
    const idx=routes[state.food].indexOf(page);
    $('#pageNum').textContent=page<=2?String(page).padStart(2,'0'):String(idx+1).padStart(2,'0');
    $('#pageName').textContent=page<=2?names[page-1]:page===9?'外卖订单':foods[state.food].name;$('#back').hidden=page===1;
    $('#toast').classList.remove('show');progress();if(page===9)showResult();if(page===10&&chickenStage==='take')takeChicken();if(page===11){flipped=true;$('#cameraStage').classList.remove('unturned');$('#flipChicken').hidden=true;moveFocus(97,75);}if(page===7&&!state.evidence.has('photo'))collect($('[data-evidence="photo"]'));if(page===2)$$('.food-card').forEach(c=>c.classList.toggle('route-done',completedFoods.has(c.dataset.food)));if(page===4)syncTeaLens();if(page===20)showReminder();tone();requestAnimationFrame(refreshGuide);
  }
  $('#back').addEventListener('click',()=>{if(state.page===2)go(1);else{const r=routes[state.food],i=r.indexOf(state.page);go(i>0?r[i-1]:2);}});
  $$('.next').forEach(btn=>btn.addEventListener('click',()=>{const p=Number(btn.dataset.from);if(btn.disabled||!state.done.has(p))return;const r=routes[state.food],i=r.indexOf(p);if(r[i+1])go(r[i+1]);}));

  // Pointer capture keeps every drag attached to the original finger/mouse.
  function drag(el, handlers) {
    let track=null;
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0 || track || handlers.disabled?.()) return;
      e.preventDefault();const s=scale();
      el.style.transition='none';if(state.page>2)el.classList.add('touch-active');
      track={id:e.pointerId,x:e.clientX,y:e.clientY,s,dx:0,dy:0};
      el.setPointerCapture(e.pointerId);handlers.start?.(track,e);
    });
    el.addEventListener('pointermove',e=>{
      if(!track||track.id!==e.pointerId)return;
      track.dx=(e.clientX-track.x)/track.s;track.dy=(e.clientY-track.y)/track.s;
      handlers.move?.(track,e);
    });
    const end=(e,cancelled=false)=>{
      if(!track||track.id!==e.pointerId)return;
      const t=track;track=null;
      if(!cancelled){
        const dx=(e.clientX-t.x)/t.s,dy=(e.clientY-t.y)/t.s;
        if(dx!==t.dx||dy!==t.dy){t.dx=dx;t.dy=dy;handlers.move?.(t,e);}
      }
      if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
      el.classList.remove("touch-active");handlers.end?.(t,e,cancelled);if(state.page>2)requestAnimationFrame(refreshGuide);
    };
    el.addEventListener('pointerup',e=>end(e));el.addEventListener('pointercancel',e=>end(e,true));
    el.addEventListener('lostpointercapture',e=>{if(track)end(e,true);});
  }
  function overlapAtCenter(el,target){const a=el.getBoundingClientRect(),b=target.getBoundingClientRect();const x=(a.left+a.right)/2,y=(a.top+a.bottom)/2;return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;}
  function pointerInside(e,target,padding=0){const r=target.getBoundingClientRect(),p=padding*scale();return e.clientX>=r.left-p&&e.clientX<=r.right+p&&e.clientY>=r.top-p&&e.clientY<=r.bottom+p;}
  function settle(el,transform=''){el.classList.remove('dragging');el.style.transition='transform .12s ease-out';el.style.transform=transform;}

  // 01: a genuine timed hold. Releasing early cancels the attempt.
  function cancelHold(){holdActive=false;cancelAnimationFrame(holdRAF);$('#holdFill').style.width='0';$('#holdBox').style.transform='';}
  function beginHold(e){
    if(state.page!==1||holdActive||(e.button!==undefined&&e.button!==0))return;
    e.preventDefault();if(!audioChoice){audioChoice=true;state.sound=true;$('#sound').setAttribute('aria-pressed','true');$('#sound').setAttribute('aria-label','关闭音乐与音效');startMusic();}holdActive=true;holdStartTime=performance.now();
    if(e.pointerId!==undefined)e.currentTarget.setPointerCapture(e.pointerId);
    function tick(now){
      if(!holdActive)return;const p=clamp((now-holdStartTime)/1000,0,1);
      $('#holdFill').style.width=p*100+'%';$('#holdBox').style.transform=`scale(${1+p*.065}) rotate(${Math.sin(now/35)*p*1.5}deg)`;
      if(p>=1){holdActive=false;complete(1);tone('win');burst(190,380);$('#holdBox').style.transform='';go(2);}else holdRAF=requestAnimationFrame(tick);
    }
    holdRAF=requestAnimationFrame(tick);
  }
  for(const el of [$('#holdBox'),$('#holdStart')]){
    el.addEventListener('pointerdown',beginHold);
    el.addEventListener('pointerup',()=>{if(holdActive){cancelHold();toast('再多按住一会儿，约1秒就好。');}});
    el.addEventListener('pointercancel',cancelHold);
    el.addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='Enter')&&!e.repeat)beginHold(e);});
    el.addEventListener('keyup',e=>{if((e.code==='Space'||e.code==='Enter')&&holdActive)cancelHold();});
  }
  window.addEventListener('blur',()=>{if(holdActive)cancelHold();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&holdActive)cancelHold();});

  // 02: three real routes, with food-specific package and storage information.
  const foodKeys=Object.keys(foods);let suppressFoodClick=0;
  function choose(key){
    if(key===state.food)return;
    state.food=key;
    $$('.food-card').forEach(c=>{const yes=c.dataset.food===key;c.classList.toggle('selected',yes);c.setAttribute('aria-pressed',String(yes));});
    $$('.choice-dots i').forEach((i,n)=>i.classList.toggle('on',foodKeys[n]===key));
    $$('.selected-food').forEach(i=>{i.src=asset(key);i.alt=foods[key].name;});
    // A different food starts a fresh investigation, preserving only the opening.
    for(let n=2;n<=15;n++)state.done.delete(n);
    state.clues.clear();state.evidence.clear();state.puzzle.clear();state.tear=0;state.decision=null;state.final=0;state.timeMax=0;
    resetInvestigation();tone();
  }
  $$('.food-card').forEach(c=>c.addEventListener('click',()=>{if(performance.now()<suppressFoodClick)return;choose(c.dataset.food);}));
  drag($('#foodShelf'),{
    start:(t,e)=>{let card=e.target;while(card&&card!==$('#foodShelf')&&!card.dataset.food)card=card.parentElement;t.food=card?.dataset.food;},
    move:t=>{$('#foodShelf').style.transform=`translateX(${clamp(t.dx*.2,-20,20)}px)`;},
    end:(t,e,c)=>{settle($('#foodShelf'));if(c)return;if(Math.abs(t.dx)>35){suppressFoodClick=performance.now()+350;choose(foodKeys[clamp(foodKeys.indexOf(state.food)+(t.dx<0?1:-1),0,2)]);}else if(t.food&&Math.hypot(t.dx,t.dy)<12){choose(t.food);}}
  });
  $('#chooseFood').addEventListener('click',()=>{resetInvestigation();complete(2);go(routes[state.food][0]);});

  // 03: strip is clipped in proportion to actual pointer travel.
  let tearStart=0,tearCommitted=false;
  function setTear(value){
    state.tear=clamp(value,0,1);const v=state.tear;
    $('.page[data-page="3"]').style.setProperty('--tear-progress',String(v));
    $('#sealStrip').style.clipPath=`inset(0 0 0 ${v*100}%)`;
    $('#tearThumb').style.left=v*285+'px';$('#tearThumb').style.transform=`rotate(${v*13}deg)`;
    $('#tearPercent').textContent=`撕开进度 ${Math.round(v*100)}%`;
    $('#tearTrack').setAttribute('aria-valuenow',String(Math.round(v*100)));
    $('.under-label').style.opacity=clamp((v-.25)/.6,0,1);$('.meal-lid').style.transform=`translateY(${-v*70}px) rotateX(${v*78}deg)`;$('.meal-lid').style.opacity=String(1-v*.9);
    if(v>=.98&&!state.done.has(3)&&tearCommitted){
      complete(3);$('#tearThumb').style.opacity='0';$('#tearPrompt').textContent='刚收到的午饭，准备开吃。';tone('win');burst(210,390);
    }
  }
  drag($('#tearTrack'),{
    disabled:()=>state.done.has(3),
    start:(t,e)=>{
      const r=$('#tearTrack').getBoundingClientRect();const startX=(e.clientX-r.left)/t.s;
      t.valid=true;tearStart=state.tear;
      if(!t.valid)toast('请抓住封条左端的箭头，再向右拖。');
    },
    move:t=>{if(t.valid)setTear(tearStart+Math.max(0,t.dx)/80);},
    end:(t,e,c)=>{if(c){if(!state.done.has(3))setTear(state.tear);return;}if(t.valid&&(state.tear>.55)){tearCommitted=true;setTear(1);}}
  });
  $('#tearTrack').addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();tearCommitted=true;setTear(state.tear+(e.key==='ArrowRight'?.1:-.1));}});

  // 06: a card follows movement and commits only past the threshold.
  function decide(answer){
    state.decision=answer;if(answer==='pause')complete(6);else{state.done.delete(6);$('.next[data-from="6"]').disabled=true;progress();}
    const pause=answer==='pause';
    $('#decisionStamp').textContent=pause?'先暂停':'再想一想';$('#decisionStamp').style.opacity='1';
    $('#decisionResult').hidden=false;$('#decisionHint').hidden=true;
    $('#decisionResult').innerHTML=pause?'<b>这份饭，不再食用。</b>':'<b>再看看：常温放了8小时。</b>';$('.page[data-page="6"]').classList.toggle('put-away',pause);
    tone(pause?'win':'error');if(pause)tone();
    $('#decisionCard').style.transform='rotate(-3deg)';$('.decision-context').classList.toggle('remind',!pause);
  }
  drag($('#decisionCard'),{
    start:()=>{$('#decisionCard').classList.add('dragging');},
    move:(t,e)=>{
      $('#decisionCard').style.transform=`translate(${clamp(t.dx,-130,130)}px,${clamp(t.dy,-40,40)}px) rotate(${clamp(t.dx*.075,-13,13)}deg)`;
      $('.decision-zone.pause').classList.toggle('highlight',t.dx<-55||pointerInside(e,$('.decision-zone.pause')));$('.decision-zone.continue').classList.toggle('highlight',t.dx>55||pointerInside(e,$('.decision-zone.continue')));
    },
    end:(t,e,c)=>{
      $$('.decision-zone').forEach(d=>d.classList.remove('highlight'));settle($('#decisionCard'),'rotate(-3deg)');
      const zone=Math.hypot(t.dx,t.dy)>12?$$('.decision-zone').find(z=>pointerInside(e,z)):null;
      if(!c&&zone)decide(zone.classList.contains('pause')?'pause':'continue');else if(!c&&Math.abs(t.dx)>=65)decide(t.dx<0?'pause':'continue');else if(!c)toast('左右滑动卡片，或直接点击下方选项。');
    }
  });
  $('#decisionCard').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();decide(e.key==='ArrowLeft'?'pause':'continue');}});

  $$('.decision-zone').forEach(el=>el.addEventListener('click',()=>decide(el.classList.contains('pause')?'pause':'continue')));

  // 07: target hit testing is based on the dragged card's visual center.
  const evidenceNames={receipt:'订单小票',photo:'食品照片',chat:'沟通记录',label:'包装信息',seal:'异常照片'};
  function collect(el){
    const key=el.dataset.evidence;
    if(key==='key'){toast('钥匙与这次食品问题没有关联，留出位置给有效证据。');tone('error');return false;}
    if(state.evidence.has(key))return true;
    state.evidence.add(key);el.classList.add('collected');el.setAttribute('aria-disabled','true');
    $('#evidenceCount').textContent=`${state.evidence.size} / 3 份相关证据`;
    const tab=document.createElement('i');tab.innerHTML=`<img src="${(key==='photo'&&photoURL?photoURL:asset(key))}" alt="${evidenceNames[key]}">`;$('#collectedTabs').append(tab);
    $('#evidenceHint').textContent=`已收集：${evidenceNames[key]}`;tone('win');progress();
    if(state.evidence.size===3){if(returnedChicken)complete(7);$('#evidenceHint').textContent='凭证已收齐。';burst(195,570);}
    return true;
  }
  $$('.evidence-card').forEach(el=>{
    const base=()=>[...el.parentElement.children].indexOf(el)%2===0?'rotate(-5deg)':'rotate(4deg)';
    drag(el,{
      disabled:()=>state.evidence.has(el.dataset.evidence),
      start:()=>el.classList.add('dragging'),
      move:(t,e)=>{el.style.transform=`translate(${t.dx}px,${t.dy}px) rotate(0deg)`;$('#evidenceBin').classList.toggle('over',pointerInside(e,$('#evidenceBin'),44)||overlapAtCenter(el,$('#evidenceBin')));},
      end:(t,e,c)=>{
        const hit=!c&&(pointerInside(e,$('#evidenceBin'),44)||overlapAtCenter(el,$('#evidenceBin')));$('#evidenceBin').classList.remove('over');
        if(hit||(!c&&Math.hypot(t.dx,t.dy)<10))collect(el);else if(!c)toast('拖到收集盒亮起后松手，也可以轻点卡片收集。');
        settle(el,base());
      }
    });
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();collect(el);}});
  });


  // Rice: preserve the paired timeline, with explicit storage conditions.
  function updateTime(){
    const h=+$('#timeline').value,p=h/12;
    $('#timeline').style.setProperty('--range',p*100+'%');
    $('#timeBadge').textContent=`${String((12+Math.floor(h))%24).padStart(2,'0')}:${Math.round((h%1)*60).toString().padStart(2,'0')}`;
    $('#restedFood').style.opacity='0';$('#storedRestedFood').style.opacity='0';$('.compare-panel.ambient').style.setProperty('--elapsed',p);$('.compare-panel.stored').style.setProperty('--elapsed',p);$('#freshFood').style.filter=`saturate(${1-p*.6}) brightness(${1-p*.12})`;
    $('#foodState').textContent=h<.1?'刚收到':h>=11.8?'久放12小时 · 不再食用':`桌上放了 ${h.toFixed(h%1?1:0)} 小时`;
    $('#storedFoodState').textContent=h<.1?'及时分装冷藏':'及时冷藏 · 留意保存期限';
    $('.compare-panel.ambient').style.backgroundColor=`rgb(${255-p*20},${240-p*36},${207-p*26})`;
    $('#timeReadout b').textContent=h<.1?'从中午，拨到晚上。':'同样的外表，不代表同样的保存经历。';
    state.timeMax=Math.max(state.timeMax,h);
    if(h>=11.8&&!state.done.has(5)){complete(5);tone('win');}
  }
  $('#timeline').addEventListener('input',updateTime);
  // Small local state machines keep each manipulation tied to its scenario.
  let flipped=false,returnedChicken=false,splitStart=0;let chickenStage='take',splitValue=0,photoURL='',captureBusy=false,focusPos={x:68,y:168},focusStart={...focusPos};
  const chickenPiece=$('#chickenPiece');
  function takeChicken(){
    if(chickenStage!=='take')return;
    chickenStage='split';chickenPiece.classList.add('on-paper');chickenPiece.style.transform='';
    chickenPiece.setAttribute('aria-label','向两侧拖动，掰开这一块炸鸡');$('#bucket').classList.add('aside');$('#paperTarget').hidden=true;$('#splitCue').hidden=false;
    $('#chickenHint').textContent='慢慢掰开这一块';$('#chickenAssist').textContent='也可点击掰开';tone();
  }
  function setSplit(v){splitValue=clamp(v,0,1);chickenPiece.style.setProperty("--split",splitValue);$("#crumbs").style.setProperty("--split",splitValue);$('.whole-piece').style.opacity=String(1-splitValue);$$('.split-half').forEach((el,i)=>{el.style.opacity=String(splitValue);el.style.transform=`translateX(${(i?1:-1)*splitValue*15}px) rotate(${(i?1:-1)*splitValue*1}deg)`;});}
  function finishSplit(){if(chickenStage!=='split')return;setSplit(1);chickenStage='open';$('#splitCue').hidden=true;$('#chickenHint').textContent='掰开了，看看里面';$('#chickenAssist').hidden=true;complete(10);tone();}
  drag(chickenPiece,{
    disabled:()=>chickenStage==='open',
    start:()=>{splitStart=splitValue;chickenPiece.classList.add('dragging');},
    move:t=>{if(chickenStage==='take')chickenPiece.style.transform=`translate(${t.dx}px,${t.dy}px) rotate(-8deg)`;else setSplit(splitStart+Math.hypot(t.dx,t.dy)/60);},
    end:(t,e,c)=>{chickenPiece.classList.remove('dragging');if(c){chickenPiece.style.transform='';if(chickenStage==='split')setSplit(splitValue);return;}if(chickenStage==='take'){const hit=pointerInside(e,$('#paperTarget'),24)||overlapAtCenter(chickenPiece,$('#paperTarget'));chickenPiece.style.transform='';if(hit||Math.hypot(t.dx,t.dy)<10)takeChicken();else toast('把这一块放到包装纸上。');}else{if(splitValue>.5)finishSplit();else setSplit(splitValue);}}
  });
  $('#chickenAssist').addEventListener('click',()=>chickenStage==='take'?takeChicken():finishSplit());
  chickenPiece.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chickenStage==='take'?takeChicken():finishSplit();}});
  function moveFocus(x,y){focusPos={x:clamp(x,0,183),y:clamp(y,0,150)};$('#cameraFrame').style.transform=`translate(${focusPos.x}px,${focusPos.y}px)`;const yes=Math.hypot(focusPos.x+73-170,focusPos.y+65-140)<95;if(yes){focusPos={x:97,y:75};$('#cameraFrame').style.transform='translate(97px,75px)';}$('#cameraFrame').classList.toggle('focused',yes);$('#cameraFrame').setAttribute('aria-valuenow',yes?'1':'0');$('#focusLabel').textContent=yes?'对焦完成':'移动取景框';$('#cameraFrame span').textContent=yes?'✓':'对准这里';$('#shutter').disabled=!yes||captureBusy||!flipped;}
  drag($('#cameraFrame'),{disabled:()=>state.done.has(11)||captureBusy,start:()=>focusStart={...focusPos},move:t=>moveFocus(focusStart.x+t.dx,focusStart.y+t.dy),end:(t,e,c)=>{if(c)moveFocus(focusStart.x,focusStart.y);}});
  $('#cameraFrame').addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')){e.preventDefault();moveFocus(focusPos.x+(e.key==='ArrowRight'?12:e.key==='ArrowLeft'?-12:0),focusPos.y+(e.key==='ArrowDown'?12:e.key==='ArrowUp'?-12:0));}});
  $('#focusAssist').addEventListener('click',()=>moveFocus(97,75));
  async function captureChicken(){
    if($('#shutter').disabled||captureBusy)return;captureBusy=true;$('#shutter').disabled=true;const token=epoch;
    try{const im=await loadImage(asset('chicken-open'));if(token!==epoch)return;const c=document.createElement('canvas');c.width=438;c.height=390;const cx=c.getContext('2d');cx.imageSmoothingEnabled=false;cx.fillStyle='#fff1c9';cx.fillRect(0,0,c.width,c.height);
      // Map the actual 146×130 viewfinder to the 270×253 displayed illustration.
      cx.drawImage(im,(35-focusPos.x)*3,(10-focusPos.y)*3,270*3,253*3);
      photoURL=c.toDataURL('image/png');$('#photoPreview').innerHTML=`<img src="${photoURL}" alt="刚才取景框拍下的炸鸡剖面"><span>已记录 ✓</span>`;$('#photoPreview').hidden=false;$('#cameraFrame').hidden=true;$('#focusAssist').hidden=true;$('#focusLabel').textContent='照片已保留';$('[data-evidence="photo"] img').src=photoURL;complete(11);tone('win');
    }catch(e){toast('照片未生成，点击快门重试。');console.error(e);}finally{captureBusy=false;if(token===epoch&&!state.done.has(11))$('#shutter').disabled=false;}
  }
  $('#shutter').addEventListener('click',captureChicken);

  let cupTurn=0,cupStart=0,lensPos={x:105,y:225},lensStart={...lensPos},markPos={x:28,y:143},markStart={...markPos};
  function turnCup(v,commit=true){cupTurn=clamp(v,-1,1);drawCup(cupTurn);$('#cupRotation').value=String(Math.round(cupTurn*100));$('#turnDot').style.left=(cupTurn+1)*120+'px';$('#turnHint').textContent=Math.abs(cupTurn)>.85?'这里，好像有点不一样':'转一转，还有另一面';if(commit&&Math.abs(cupTurn)>.95&&!state.done.has(12)){complete(12);tone();}}
  $('#cupRotation').addEventListener('input',()=>turnCup(+$('#cupRotation').value/100));
  drag($('#turnCup'),{start:()=>cupStart=cupTurn,move:t=>turnCup(cupStart+t.dx/110,false),end:(t,e,c)=>{turnCup(c?cupStart:(Math.abs(cupTurn)>.75?Math.sign(cupTurn):cupTurn),!c);}});
  $('#turnAssist').addEventListener('click',()=>turnCup(cupTurn<.95?cupTurn+.34:0));
  $('#turnCup').addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turnCup(cupTurn+(e.key==='ArrowRight'?.17:-.17));}});
  function syncTeaLens(){setLens(lensPos.x,lensPos.y,false);}
  function setLens(x,y,detect=true){
    lensPos={x:clamp(x,58,278),y:clamp(y,45,265)};
    $('#lens').style.transform=`translate(${lensPos.x-56}px,${lensPos.y-56}px)`;
    $('#lensZoom').style.backgroundImage=`url('${asset('tea-angle-6')}')`;
    $('#lensZoom').style.backgroundSize='540px 506px';
    $('#lensZoom').style.backgroundPosition=`${49-(lensPos.x-24)*2}px ${49-(lensPos.y-25)*2}px`;
    if(detect&&Math.hypot(lensPos.x-195,lensPos.y-167)<48&&!state.done.has(4)){complete(4);state.clues.add('seal');$('#sealMark').hidden=false;$('#lensHint').textContent='疑似异物，先别喝';tone('win');}
  }
  drag($('#lens'),{start:()=>lensStart={...lensPos},move:t=>setLens(lensStart.x+t.dx,lensStart.y+t.dy),end:(t,e,c)=>{if(c)setLens(lensStart.x,lensStart.y,false);}});
  $('#lens').addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')){e.preventDefault();setLens(lensPos.x+(e.key==='ArrowRight'?12:e.key==='ArrowLeft'?-12:0),lensPos.y+(e.key==='ArrowDown'?12:e.key==='ArrowUp'?-12:0));}});
  $('#lensAssist').addEventListener('click',()=>setLens(195,167));
  function setMark(x,y,commit=false){markPos={x:clamp(x,0,196),y:clamp(y,0,190)};$('#annotationMark').style.transform=`translate(${markPos.x}px,${markPos.y}px)`;if(commit){const yes=Math.hypot(markPos.x+32-165,markPos.y+30-135)<78;if(yes){markPos={x:133,y:105};$('#annotationMark').style.transform='translate(133px,105px)';}$('#annotationMark').classList.toggle('marked',yes);$('#feedbackTag').hidden=!yes;$('#submitFeedback').disabled=!yes;$('#annotationHint').textContent=yes?'问题标好了，可以保存':'框住疑似异物的位置';}}
  drag($('#annotationMark'),{disabled:()=>state.done.has(8),start:()=>markStart={...markPos},move:t=>setMark(markStart.x+t.dx,markStart.y+t.dy,true),end:(t,e,c)=>{if(c)setMark(markStart.x,markStart.y);else setMark(markPos.x,markPos.y,true);}});
  $('#annotationMark').addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')){e.preventDefault();setMark(markPos.x+(e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0),markPos.y+(e.key==='ArrowDown'?10:e.key==='ArrowUp'?-10:0),true);}});
  $('#markAssist').addEventListener('click',()=>setMark(133,105,true));
  $('#submitFeedback').addEventListener('click',async()=>{if($('#submitFeedback').disabled)return;$('#submitFeedback').disabled=true;await makeTeaPhoto();if(!teaPhoto){$('#submitFeedback').disabled=false;toast('照片未保存，请重试');return;}complete(8);$('#feedbackReceipt').hidden=true;$('#submitFeedback').hidden=true;$('.next[data-from="8"]').hidden=false;$('#markAssist').hidden=true;$('#annotationHint').textContent='位置已标好，打开订单反馈';tone('win');});

  const resultCopy={rice:'这一餐，别只看外表。',chicken:'发现未熟，先停这一口。',tea:'发现异物，先停这一口。'};
  function showResult(){prepareOrder();$('#phoneArrival').hidden=true;$('#orderScreen').hidden=false;$('#orderScreen').scrollTop=0;}
  $('#replay').addEventListener('click',()=>go(2));
  // A real, locally generated PNG based on this run, with no remote upload.
  let posterURL;
  function loadImage(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});}
  function panel(ctx,x,y,w,h,fill){ctx.fillStyle='#29483f';ctx.fillRect(x+6,y+7,w,h);ctx.fillStyle=fill;ctx.fillRect(x,y,w,h);ctx.strokeStyle='#29483f';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);}
  async function generatePoster(){
    if(!state.done.has(9))return;
    const button=$('#makePoster');button.disabled=true;button.textContent='正在绘制你的公益卡…';
    try{
      const c=document.createElement('canvas');c.width=900;c.height=1440;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
      ctx.fillStyle='#a2e4ce';ctx.fillRect(0,0,900,1440);
      ctx.strokeStyle='#b7eedb';ctx.lineWidth=2;for(let x=0;x<900;x+=54){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,1440);ctx.stroke();}for(let y=0;y<1440;y+=54){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(900,y);ctx.stroke();}
      const font='"PingFang SC","Microsoft YaHei",sans-serif';
      panel(ctx,242,55,416,62,'#fff1bc');ctx.textAlign='center';ctx.fillStyle='#29483f';ctx.font=`900 32px ${font}`;ctx.fillText('外卖盲盒 · 我的安全提醒',450,98);
      panel(ctx,70,160,760,188,'#fff7d2');ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#29483f';ctx.font=`900 54px ${font}`;ctx.font=`900 43px ${font}`;ctx.fillText(reminders[state.food].title,450,232,700);ctx.fillStyle='#e3587e';ctx.font=`800 30px ${font}`;ctx.fillText('食品安全不靠运气。',450,300,700);ctx.textBaseline='alphabetic';
      const food=await loadImage(asset(reminders[state.food].food));ctx.drawImage(food,140,368,620,425);
      panel(ctx,180,777,540,68,'#ffe18c');ctx.fillStyle='#29483f';ctx.font=`850 29px ${font}`;ctx.fillText(`${foods[state.food].name}路线  ·  拒绝安全盲选`,450,821);
      const items=state.food==='rice'?[['clock','看时间','不能忽略放置时间。'],['cold','看保存','及时按食品特点妥善保存。'],['stop','不冒险','放置过久，不凭外观赌安全。']]:state.food==='tea'?[['check-cup','查异物','转到另一面，也要仔细看。'],['photo','标异常','把异物位置说清楚。'],['chat','联系处理','暂停饮用，保留包装和订单。']]:[['stop','暂停食用','发现未熟问题，先别继续吃。'],['receipt','留存凭证','照片、订单与包装信息。'],['chat','联系处理','通过订单联系商家或平台。']];
      for(let i=0;i<3;i++){
        const y=883+i*112;panel(ctx,80,y,740,95,['#fff0bc','#ffd0d1','#c4e5ed'][i]);
        ctx.drawImage(await loadImage(asset(items[i][0])),102,y+8,76,76);ctx.textAlign='left';ctx.fillStyle='#29483f';ctx.font=`850 29px ${font}`;ctx.fillText(items[i][1],205,y+38);ctx.font=`24px ${font}`;ctx.fillText(items[i][2],205,y+73);
      }
      ctx.textAlign='center';ctx.fillStyle='#29483f';ctx.font=`800 26px ${font}`;ctx.fillText(`${foods[state.food].name} · 食品安全探索已完成`,450,1264);
      ctx.font=`21px ${font}`;ctx.fillText(resultCopy[state.food],450,1304);
      ctx.font=`19px ${font}`;ctx.fillStyle='#537b67';ctx.fillText('留意这一餐，让食品安全成为日常。',450,1360);ctx.fillText(state.food==='rice'?'保存经历由自己记录，久放餐食不冒险。':'发现异常，暂停食用，保留证据，联系商家或平台。',450,1392);
      const blob=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('无法生成图片')),'image/png'));
      if(posterURL)URL.revokeObjectURL(posterURL);posterURL=URL.createObjectURL(blob);
      $('#posterImage').src=posterURL;$('#downloadPoster').href=posterURL;
      $('#posterDialog').showModal();tone('win');
    }catch(error){toast('海报暂未生成，请使用在线版重试。');console.error('Poster generation failed',error);}
    finally{button.disabled=false;button.textContent='保存提醒卡';}
  }
  $('#makePoster').addEventListener('click',generatePoster);
  $('#closePoster').addEventListener('click',()=>$('#posterDialog').close());
  $('#posterDialog').addEventListener('click',e=>{if(e.target===$('#posterDialog')){const r=$('#posterDialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('#posterDialog').close();}});


  function resetInvestigation(){
    epoch++;for(let n=3;n<=21;n++)state.done.delete(n);state.clues.clear();state.evidence.clear();state.tear=0;state.timeMax=0;state.decision=null;
    $$('.next').forEach(b=>b.disabled=true);tearCommitted=false;$('#tearThumb').style.opacity='1';setTear(0);$('#tearPrompt').textContent='向右拖动封条';
    $('#timeline').value='0';$('#restedFood').src=asset('rice-rested');$('#storedRestedFood').src=asset('rice-rested');updateTime();
    $('#decisionCard').style.transform='rotate(-3deg)';$('#decisionStamp').style.opacity='0';$('#decisionResult').hidden=true;$('#decisionHint').hidden=false;$('.decision-context').classList.remove('remind');
    $$('.evidence-card').forEach(el=>{el.classList.remove('collected');el.removeAttribute('aria-disabled');el.style.transform='';});$('#collectedTabs').innerHTML='';$('#evidenceCount').textContent='0 / 3 份相关证据';$('#evidenceHint').textContent='拖进记录夹，也可以轻点收集';
    chickenStage='take';splitValue=0;photoURL='';captureBusy=false;chickenPiece.classList.remove('on-paper','dragging');chickenPiece.style.transform='';chickenPiece.setAttribute('aria-label','把一块炸鸡拖到包装纸上');$('#bucket').classList.remove('aside');$('#paperTarget').hidden=false;$('#splitCue').hidden=true;setSplit(0);$('#chickenHint').textContent='取一块，放到包装纸上';$('#chickenAssist').hidden=false;$('#chickenAssist').textContent='也可点击取出';
    $('#cameraFrame').hidden=false;$('#photoPreview').hidden=true;$('#focusAssist').hidden=false;moveFocus(25,145);$('[data-evidence="photo"] img').src=asset('photo');
    turnCup(0);lensPos={x:105,y:225};syncTeaLens();$('#sealMark').hidden=true;$('#lensHint').textContent='拿起放大镜，看看杯口';setMark(28,143,false);$('#annotationMark').classList.remove('marked');$('#feedbackTag').hidden=true;$('#feedbackReceipt').hidden=true;$('#submitFeedback').hidden=false;$('#submitFeedback').disabled=true;$('.next[data-from="8"]').hidden=true;$('#markAssist').hidden=false;$('#annotationHint').textContent='把框移到异物处';
    $('#makePoster').disabled=true;resetStory();resetNewScenes();progress();
  }
  let fridgeOpen=false,riceStored=false,lidOpen=false,cupUnpacked=false,orderConfirmed=false,orderFinished=false,teaPhoto='';
  function fridgeToggle(){fridgeOpen=!fridgeOpen;$('.fridge').classList.toggle('open',fridgeOpen);if(riceStored){if(!fridgeOpen){complete(13);$('#hint13').textContent='关好门，妥善冷藏';}else{state.done.delete(13);$('.next[data-from="13"]').disabled=true;$('#hint13').textContent='盒饭放好了，关上门';}}refreshGuide();tone();}
  function storeMeal(){if(riceStored)return;if(!fridgeOpen)fridgeToggle();riceStored=true;$('#storeRice').classList.add('stored');$('#storeRice').style.transform='';$('#storeRice').style.transition='left .25s,top .25s,width .25s';$('#hint13').textContent='盒饭放好了，关上门';refreshGuide();tone();}
  $('#fridgeDoor').addEventListener('click',fridgeToggle);
  drag($('#storeRice'),{disabled:()=>riceStored,move:t=>$('#storeRice').style.transform=`translate(${t.dx}px,${t.dy}px) rotate(-5deg)`,end:(t,e,c)=>{const hit=pointerInside(e,$('#coldTarget'),55);$('#storeRice').style.transform='';if(!c&&(hit||t.dx>70||Math.hypot(t.dx,t.dy)<12))storeMeal();}});
  $('#assist13').addEventListener('click',()=>{if(!fridgeOpen&&!riceStored)fridgeToggle();else if(!riceStored)storeMeal();else fridgeToggle();});
  function openBucket(){lidOpen=true;$('#bucketLid').classList.add('opened');$('#takePiece').hidden=false;$('#hint14').textContent='拿一块，放到衬纸上';tone();}
  function takeToPaper(){if(!lidOpen)return;$('#takePiece').classList.add('placed');$('#takePiece').style.transform='';$('.paper-label').hidden=true;$('#hint14').textContent='掰开看看里面';complete(14);tone();}
  $('#bucketLid').addEventListener('click',openBucket);
  drag($('#takePiece'),{disabled:()=>state.done.has(14),move:t=>$('#takePiece').style.transform=`translate(${t.dx}px,${t.dy}px) rotate(8deg)`,end:(t,e,c)=>{const hit=pointerInside(e,$('#takeTarget'),45);$('#takePiece').style.transform='';if(!c&&(hit||Math.hypot(t.dx,t.dy)<10))takeToPaper();}});
  $('#assist14').addEventListener('click',()=>lidOpen?takeToPaper():openBucket());
  function unpack(){cupUnpacked=true;$('.unpack').classList.add('unpacked');$('#unpackCup').style.transform='';$('#hint15').textContent='吸管先不拆，转过来看看';complete(15);tone();}
  drag($('#unpackCup'),{disabled:()=>cupUnpacked,move:t=>$('#unpackCup').style.transform=`translate(${clamp(t.dx,-30,30)}px,${clamp(t.dy,-170,0)}px)`,end:(t,e,c)=>{if(!c&&(t.dy< -35||Math.hypot(t.dx,t.dy)<12))unpack();else $('#unpackCup').style.transform='';}});
  $('#assist15').addEventListener('click',unpack);
  $('#flipChicken').addEventListener('click',()=>{flipped=true;$('#cameraStage').classList.remove('unturned');$('#flipChicken').hidden=true;moveFocus(97,75);refreshGuide();tone();});
  $('#returnChicken').addEventListener('click',()=>{returnedChicken=true;$('#returnChicken').classList.add('returned');$('#returnChicken span').textContent='餐品与原包装已保留';if(state.evidence.size===3)complete(7);tone();});
  const cupSvg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 150" shape-rendering="geometricPrecision" stroke-linejoin="round" stroke-linecap="round"><defs><clipPath id="cupClip"><path d="M36 30H124L113 136L108 143H52L46 136Z"/></clipPath></defs><path d="M36 30H124L113 136L108 143H52L46 136Z" fill="#d59b70" stroke="#283c3b" stroke-width="3"/><g clip-path="url(#cupClip)"><path d="M44 32H116L106 136H55Z" fill="#efc79f"/><path d="M49 40H111L105 104H54Z" fill="#f5d7b0"/><path d="M38 37H46L55 138H48Z" fill="#b87d59"/><path d="M113 35H121L110 140H104Z" fill="#b87d59"/><path id="cupHighlight" d="M49 43H54L60 125H55Z" fill="#fff1d4"/><g fill="#3f3535">${[[60,118],[80,127],[98,116],[68,136],[97,135],[86,110],[56,129],[103,126]].map(([x,y])=>`<path d="M${x-4} ${y-3}h3v-3h5v3h3v6h-3v3h-5v-3h-3Z"/>`).join('')}</g><g id="cupLabel"><path d="M60 63H100V96H60Z" fill="#fff3ca" stroke="#496651" stroke-width="2"/><path d="M67 71H93V75H67ZM73 82H87V86H73Z" fill="#598f79"/></g><g id="cupSeam" stroke="#c69975"><path d="M80 40V106M83 43V103"/></g></g><path d="M30 28L38 20H122L130 28V37L122 44H38L30 37Z" fill="#fff0cf" stroke="#283c3b" stroke-width="3"/><path d="M39 27H121V33H39Z" fill="#d6b58e"/><path d="M40 37H120" stroke="#ad865f" stroke-width="2"/><g id="cupDamage"><path d="M96 74Q101 72 107 76L105 82L109 87Q103 86 98 89L97 82L94 79Z" fill="#eee8da" fill-opacity=".35" stroke="#a99a80" stroke-opacity=".65" stroke-width=".7"/><path d="M98 76L103 80L105 85M103 80L106 77" fill="none" stroke="#fff4df" stroke-opacity=".7" stroke-width=".8"/></g></svg>`;
  const cupHost=document.createElement('div');cupHost.className='cup-render';cupHost.innerHTML=cupSvg;$('#turnCup').append(cupHost);$('#cupView').hidden=true;
  function drawCup(v){const a=v*Math.PI,cs=Math.cos(a),sn=Math.sin(a);$('#cupLabel').setAttribute('transform',`translate(${80-53*sn} 0) scale(${Math.max(.015,Math.abs(cs))} 1) translate(-80 0)`);$('#cupLabel').style.opacity=cs>0?1:0;$('#cupSeam').setAttribute('transform',`translate(${48*Math.sin(a+Math.PI)} 0)`);$('#cupSeam').style.opacity=Math.max(0,-cs);$('#cupDamage').style.opacity=clamp((Math.abs(v)-.56)/.32,0,1);$('#cupDamage').setAttribute('transform',`translate(${(1-Math.abs(v))*-32} 0)`);$('#cupHighlight').setAttribute('transform',`translate(${sn*4} 0)`);}
  function prepareOrder(){$('#chooseIssue').textContent=state.food==='chicken'?'餐品疑似未熟':'饮品中发现疑似异物';$('#chooseIssue').setAttribute('aria-pressed',String(orderConfirmed));const o=orders[state.food],rice=state.food==='rice';$('#phoneArrival').hidden=false;$('#orderScreen').hidden=true;$('#endingFood').src=asset(state.food);$('#orderFood').src=asset(state.food);$('#orderShop').textContent=o.shop;$('#orderDish').textContent=o.dish;$('#orderNumber').textContent='订单 '+o.id;$('#orderTime').textContent=o.arrived;$('#orderHistory').innerHTML=rice?'<span>12:00　订单送达</span><span>12:00—次日00:00　桌上这份未冷藏</span><small>后续保存为个人记录，与商家订单分开。</small>':`<span>${o.arrived}　订单送达</span><span>检查餐品　保留照片与包装</span>`;$('#orderPhoto').src=rice?asset('clock'):state.food==='chicken'?photoURL||asset('chicken-open'):teaPhoto||asset('tea-angle-6');$('#proofTitle').textContent=rice?'我的保存记录':'问题反馈';$('#proofIssue').textContent=rice?'常温久放，不再食用':state.food==='chicken'?'餐品疑似未熟':'饮品中发现疑似异物';$('#proofNote').textContent=rice?'这份餐食的处理选择':state.food==='chicken'?'断面照片 · 原包装已保留':'异常位置已标记 · 吸管未拆';$('#orderSubmit').textContent=rice?'保存本次检查记录':'联系商家';$('#orderHistory').hidden=true;$('#orderDetails span').textContent='查看记录 ＋';renderOrder();}
  function renderOrder(){const rice=state.food==='rice';$('#proofBadge').textContent=orderConfirmed?'已确认':'待确认';$('#confirmProof').textContent=orderConfirmed?'✓ 已确认':'确认这份记录';$('#orderSubmit').disabled=!orderConfirmed;$('#orderSubmit').hidden=orderFinished;$('#orderReceipt').hidden=!orderFinished;$('#orderEnding').hidden=!orderFinished;$('#orderStatus').textContent=orderFinished?(rice?'检查已完成':'等待处理'):'已送达';$('#orderSubtitle').textContent=orderFinished?(rice?'本次保存经历已记录':'待处理 · 请保留餐品与凭证'):'这一份，认真对待';$('#receiptTitle').textContent=rice?'✓ 个人检查记录已保存':'已留下问题记录';$('#receiptNote').textContent=rice?'记录保存经历，不凭外表判断。':'餐品与原包装先留好，等待联系处理。';}
  $('#openOrder').addEventListener('click',()=>{$('#phoneArrival').hidden=true;$('#orderScreen').hidden=false;$('#orderScreen').scrollTop=0;tone();});
  $('#orderDetails').addEventListener('click',()=>{$('#orderHistory').hidden=!$('#orderHistory').hidden;$('#orderDetails span').textContent=$('#orderHistory').hidden?'查看记录 ＋':'收起记录 −';});
  $('#confirmProof').addEventListener('click',()=>{orderConfirmed=true;renderOrder();tone();});
  $('#orderSubmit').addEventListener('click',()=>{if(orderFinished||!orderConfirmed)return;orderConfirmed=true;orderFinished=true;completedFoods.add(state.food);complete(9);$('#makePoster').disabled=false;renderOrder();$('#orderEnding').scrollIntoView({behavior:'smooth',block:'end'});tone('win');});
  async function makeTeaPhoto(){const run=epoch;try{const im=await loadImage(asset('tea-angle-6'));if(run!==epoch)return;const c=document.createElement('canvas');c.width=460;c.height=432;const x=c.getContext('2d');x.fillStyle='#d8eddf';x.fillRect(0,0,460,432);x.drawImage(im,0,0,460,432);x.strokeStyle='#e05f81';x.lineWidth=6;x.strokeRect((markPos.x-15)*2,(markPos.y-12)*2,128,120);teaPhoto=c.toDataURL();}catch(e){console.error(e);}}

  function resetStory(){fridgeOpen=false;riceStored=false;lidOpen=false;cupUnpacked=false;orderConfirmed=false;orderFinished=false;teaPhoto='';flipped=false;returnedChicken=false;$('.fridge').classList.remove('open');$('#storeRice').classList.remove('stored');$('#hint13').textContent='打开冰箱，放好这份饭';$('#bucketLid').classList.remove('opened');$('#takePiece').hidden=true;$('#takePiece').classList.remove('placed');$('.paper-label').hidden=false;$('#hint14').textContent='掀开盖子';$('.unpack').classList.remove('unpacked');$('#hint15').textContent='拿出杯子，先看一看';$('#flipChicken').hidden=false;$('#returnChicken').classList.remove('returned');$('#returnChicken span').textContent='先放回原包装';$('.page[data-page="6"]').classList.remove('put-away');$('#orderScreen').hidden=true;}


  let guideTimer;
  const guideHand='<svg viewBox="0 0 32 40" aria-hidden="true"><path d="M9 23V8h6v13h3v-6h5v7h4v12l-6 5H11L3 28v-6h4l5 7" fill="#fff6d5" stroke="#385c50" stroke-width="2"/></svg>';
  const gesture=document.createElement('span');gesture.className='gesture-cue';gesture.innerHTML=guideHand;
  function refreshGuide(){
    clearTimeout(guideTimer);$$('.action-focus').forEach(el=>el.classList.remove('action-focus'));gesture.remove();
    $$('.story').forEach(el=>el.classList.toggle('scene-done',state.done.has(+el.dataset.page)));
    if(state.page<3)return;
    const page=$(`.page[data-page="${state.page}"]`);page.classList.remove('show-help');
    let target=null,kind='tap';
    if(state.page===9)target=orderFinished?$('#toReminder'):!orderConfirmed?$('#chooseIssue'):$('#orderSubmit');
    else if(state.done.has(state.page))target=$('.next',page);
    else switch(state.page){
      case 3:target=$('#tearTrack');kind='right';break;
      case 13:target=riceStored||!fridgeOpen?$('#fridgeDoor'):$('#storeRice');kind=riceStored||!fridgeOpen?'tap':'right';break;
      case 14:target=lidOpen?$('#takePiece'):$('#bucketLid');kind=lidOpen?'right':'tap';break;
      case 15:target=$('#unpackCup');kind='up';break;
      case 10:target=chickenPiece;kind='right';break;
      case 11:target=flipped?($('#shutter').disabled?$('#cameraFrame'):$('#shutter')):$('#cameraStage');break;
      case 12:target=$('#cupRotation');kind='right';break;
      case 4:target=$('#lens');kind='up';break;
      case 8:target=$('#submitFeedback').disabled?$('#annotationMark'):$('#submitFeedback');kind=$('#submitFeedback').disabled?'up':'tap';break;
      case 5:target=$('.time-controls');kind='right';break;
      case 6:target=$('.decision-zones');break;
      case 7:target=!returnedChicken?$('#returnChicken'):$('.evidence-card:not(.collected)');break;
      case 9:target=orderFinished?$('#toReminder'):!orderConfirmed?$('#chooseIssue'):$('#orderSubmit');break;
      case 16:target=$('#noticePhone');break;case 17:target=$('.new-range');kind='right';break;case 18:target=$('#rewindClock');break;case 19:target=$('#putStraw');kind='right';break;case 21:target=$('#inspectChicken');break;
    }
    const tips={3:'向右撕',13:riceStored?'关好门':fridgeOpen?'拖入冰箱':'打开冰箱',14:lidOpen?'取出鸡腿':'打开盒盖',15:'拿出奶茶',10:'向两侧掰',11:$('#shutter').disabled?'拖框或点选':'点击快门',12:'拖动滑杆',4:'点开看看',8:$('#submitFeedback').disabled?'拖框或点选':'点击拍照',5:'滑动时钟',6:'选一个处理方式',16:'查看消息',17:'滑动时钟',18:'拨回中午',21:'点开看看',9:'确认问题'};let cue=$('.step-cue',page);if(!cue){cue=document.createElement('div');cue.className='step-cue';page.append(cue);}cue.textContent=state.done.has(state.page)?'点击下方继续':tips[state.page]||'';cue.hidden=!cue.textContent||state.page===20;
    if(target&&!target.hidden){target.classList.add('action-focus');if(state.page===9||!target.matches('.next,#orderSubmit,#shutter,#submitFeedback')){target.append(gesture);gesture.dataset.kind=kind;}}
    guideTimer=setTimeout(()=>{if(state.page===+page.dataset.page&&!state.done.has(state.page))page.classList.add('show-help');},4500);
  }
  // Tapping or dragging anywhere on the photo/cup can position the inspection tool.
  function stageTap(el,handler){let down;el.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});el.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>14*scale())return;const r=el.getBoundingClientRect();handler((e.clientX-r.left)/scale(),(e.clientY-r.top)/scale(),e);refreshGuide();});}
  stageTap($('#cameraStage'),(x,y)=>{if(state.done.has(11))return;if(!flipped)$('#flipChicken').click();else {moveFocus(x-73,y-65);refreshGuide();}});
  stageTap($('#teaInspection'),(x,y)=>{if(state.done.has(4))return;if(Math.hypot(x-195,y-167)<80)setLens(195,167);else setLens(x,y);});
  stageTap($('#annotation'),(x,y)=>{if(!state.done.has(8))setMark(x-32,y-30,true);});
  $('#coldTarget').addEventListener('click',()=>{if(fridgeOpen)storeMeal();});
  $('#takeTarget').addEventListener('click',()=>{if(lidOpen)takeToPaper();});
  document.addEventListener('click',()=>{if(state.page>2)requestAnimationFrame(refreshGuide);});
  document.addEventListener('keyup',()=>{if(state.page>2)requestAnimationFrame(refreshGuide);});
  $$('.story').forEach(page=>{const help=document.createElement('button');help.className='visual-help';help.textContent='?';help.setAttribute('aria-label','显示操作提示');help.addEventListener('click',e=>{e.stopPropagation();page.classList.toggle('show-help');clearTimeout(guideTimer);});page.append(help);});


  const reminders={rice:{title:'存得妥当，吃得安心。',food:'rice',tips:[['clock','留意时间'],['cold','妥善保存'],['stop','久放不冒险']]},chicken:{title:'外皮酥脆，里面也要熟透。',food:'chicken-open',tips:[['stop','暂停食用'],['photo','保留凭证'],['chat','联系处理']]},tea:{title:'发现异物，先停这一口。',food:'tea-angle-6',tips:[['check-cup','查看饮品'],['stop','异常先停'],['chat','留证联系']]}};
  function showReminder(){const d=reminders[state.food];complete(20);state.done.add(9);completedFoods.add(state.food);$('#makePoster').disabled=false;$('#reminderTitle').textContent=d.title;$('#reminderFood').src=asset(d.food);$('#reminderTips').innerHTML=d.tips.map(([im,t])=>`<div><img src="${asset(im)}" alt=""><b>${t}</b></div>`).join('');progress();}
  $('.reminder-actions').append($('#makePoster'),$('#replay'));
  $('#toReminder').addEventListener('click',()=>go(20));
  $('#chooseIssue').addEventListener('click',()=>{orderConfirmed=true;$('#chooseIssue').setAttribute('aria-pressed','true');renderOrder();});
  $('#noticePhone').addEventListener('click',()=>{$('#noticePhone').classList.add('read');$('#noticePhone em').textContent='好，我马上来';$('#noticeResult').hidden=false;complete(16);});
  $('#elapsedTime').addEventListener('input',()=>{const h=+$('#elapsedTime').value,p=h/12;$('#elapsedScene').style.setProperty('--night',p);$('#elapsedClock').textContent=String((12+Math.floor(h))%24).padStart(2,'0')+':'+String(Math.round(h%1*60)).padStart(2,'0');$('#skyIcon').textContent=h>5?'☾':'☀';if(h>=11.8)complete(17);});
  $('#rewindClock').addEventListener('click',()=>{if(state.done.has(18))return;$('#rewindClock').classList.add('rewound');$('#rewindClock b').textContent='12:00';$('#rewindResult').textContent='重新回到出门前';complete(18);});
  function putStraw(){if(state.done.has(19))return;$('#putStraw').classList.add('put-down');$('#strawResult').hidden=false;complete(19);}
  drag($('#putStraw'),{disabled:()=>state.done.has(19),move:t=>$('#putStraw').style.transform=`translate(${t.dx}px,${t.dy}px) rotate(-12deg)`,end:(t,e,c)=>{$('#putStraw').style.transform='';if(!c)putStraw();}});
  $('#putStraw').addEventListener('click',putStraw);
  $('#inspectChicken').addEventListener('click',()=>{$('#inspectChicken').classList.add('close-up');$('#inspectResult').hidden=false;complete(21);});
  function resetNewScenes(){$('#noticePhone').classList.remove('read');$('#noticePhone em').textContent='查看消息';$('#noticeResult').hidden=true;$('#elapsedTime').value=0;$('#elapsedScene').style.setProperty('--night',0);$('#elapsedClock').textContent='12:00';$('#skyIcon').textContent='☀';$('#rewindClock').classList.remove('rewound');$('#rewindClock b').textContent='00:00';$('#rewindResult').textContent='回到准备出门的那一刻';$('#putStraw').classList.remove('put-down');$('#strawResult').hidden=true;$('#inspectChicken').classList.remove('close-up');$('#inspectResult').hidden=true;}
  $('.next[data-from="3"]').textContent='准备开饭';$('.next[data-from="6"]').textContent='如果当时……';$('.next[data-from="13"]').textContent='看看两种保存经历';$('.next[data-from="5"]').textContent='记住这份提醒';$('.next[data-from="11"]').textContent='打开对应订单';
  $('.turn-indicator span:first-of-type').textContent='另一面';$('.turn-indicator span:last-of-type').textContent='另一面';
  const about=document.createElement('button');about.className='about-story';about.textContent='作品说明';about.addEventListener('click',()=>toast('食品安全互动情境作品；不连接真实商家。颜色不能单独判断生熟，冷藏也不等于无限保鲜。'));$('.reminder-actions').after(about);

  document.addEventListener('dragstart',e=>e.preventDefault());
  resetInvestigation();progress();
})();
