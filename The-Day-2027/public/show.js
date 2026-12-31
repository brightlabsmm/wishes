import {scene} from './world.js'

const $=id=>document.getElementById(id)
const app=$('app')
const mid=Date.parse('2027-01-01T00:00:00+06:30')

const paths={
  lamp:'M5 4Q12 1 19 4L17 17Q12 19 7 17Z M5 5Q12 8 19 5M7 15Q12 13 17 15M10 6L11 14M14 6L13 14M12 18V23M9 18V21M15 18V21',
  mail:'M2 5H22V19H2ZM2 6L12 13L22 6',
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12H22M12 2Q3 12 12 22Q21 12 12 2',
  mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
  sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6V12L16 14',
  ground:'M3 19H21M12 19V7M8 11L12 7L16 11',
  side:'M2 12H22M4 12Q12 4 20 12Q12 20 4 12M12 12a2.5 2.5 0 1 0 0 .01',
  top:'M12 3V15M8 11L12 15L16 11M4 19H20',
  tag:'M4 6H20V16H9L4 20Z'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55"><path d="'+paths[k]+'"/></svg>'

app.innerHTML=
  '<div id="veil"></div>'+
  '<canvas id="fx"></canvas>'+
  '<div id="wish-layer" aria-label="Floating wishes"></div>'+
  '<header><div class="brand">'+icon('lamp')+'The Day</div><div class="row"><button id="language"></button><button id="audio" class="round" aria-label="Sound">'+icon('mute')+'</button></div></header>'+
  '<div id="center"></div>'+
  '<div id="viewbar" role="group" aria-label="Camera view"></div>'+
  '<div id="drag-hint"></div>'+
  '<footer></footer>'+
  '<div id="finale"></div>'

let en=false,gift=false,data={},color=0,later=false,offset=0,count=null,ctx,enabled=false,seen=new Set(),requestId,arrival=false,stage='home'
let labelsVisible=true,activeView='side',hintDismissed=false
let shared=[],publish=false,visible=[]
const now=()=>Date.now()+offset
const t=(my,english)=>en?english:my
const center=$('center'),foot=document.querySelector('footer'),viewbar=$('viewbar'),dragHint=$('drag-hint'),wishLayer=$('wish-layer')

function boom(){
  if(!enabled)return
  const b=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),a=b.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=(Math.random()-.5)*Math.exp(-6*i/a.length)
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  src.buffer=b;filter.frequency.value=220;src.connect(filter).connect(ctx.destination);src.start()
}
$('audio').onclick=()=>{ctx??=new AudioContext();ctx.resume();enabled=!enabled;$('audio').innerHTML=icon(enabled?'sound':'mute');boom()}

const colors=['#ff922d','#fa4440','#ffecd0','#519afa','#ff88b1']

// Pool of reusable DOM elements for 3D-tracked floating wish labels
const MAX_TAGS=8
const tagPool=[]
for(let i=0;i<MAX_TAGS;i++){
  const b=document.createElement('button')
  b.className='wish-tag'
  b.style.opacity='0'
  b.style.pointerEvents='none'
  b.dataset.wishId=''
  b.dataset.wishIndex='-1'
  b.innerHTML='<i></i><span><strong dir="auto"></strong><small></small></span>'
  b.onclick=()=>{
    const idx=Number(b.dataset.wishIndex)
    if(idx>=0&&idx<visible.length)readWish(idx)
  }
  wishLayer.appendChild(b)
  tagPool.push(b)
}

function updateWishTags(items){
  if(stage!=='sky'||!labelsVisible||!items.length){
    for(const b of tagPool){
      b.style.opacity='0'
      b.style.pointerEvents='none'
    }
    return
  }
  for(let i=0;i<MAX_TAGS;i++){
    const b=tagPool[i]
    const it=items[i]
    if(!it){
      b.style.opacity='0'
      b.style.pointerEvents='none'
      continue
    }
    if(b.dataset.wishId!==it.id){
      b.dataset.wishId=it.id
      b.style.setProperty('--tint',colors[it.color]||colors[0])
      b.querySelector('strong').textContent=it.wish
      b.querySelector('small').textContent=it.brand?'The Day':t('အမည်မဖော်လိုသူ','Anonymous')
    }
    b.dataset.wishIndex=String(it.index)
    b.style.transform=`translate3d(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px,0) translate(-50%,-100%) scale(${it.scale.toFixed(3)})`
    b.style.opacity=it.opacity.toFixed(2)
    b.style.pointerEvents=it.opacity>0.18?'auto':'none'
  }
}

const world=scene($('fx'),now,mid,colors,boom,{
  onSelectWish(idx){
    if(stage==='sky'&&idx>=0&&idx<visible.length)readWish(idx)
  },
  onProjectWishes(items){
    updateWishTags(items)
  },
  onDragChange(dragging){
    app.classList.toggle('dragging',dragging)
  },
  onFirstInteract(){
    hintDismissed=true
    dragHint.classList.add('hidden')
  }
})

function renderViewBar(){
  const views=[
    {id:'ground',label:t('မြေပြင်','Ground'),ic:'ground'},
    {id:'side',label:t('ဘေးဘက်','Side'),ic:'side'},
    {id:'top',label:t('အပေါ်စီး','Top'),ic:'top'},
  ]
  viewbar.innerHTML=views.map(v=>
    '<button type="button" data-view="'+v.id+'" class="'+(activeView===v.id?'chosen':'')+'">'+icon(v.ic)+'<span>'+v.label+'</span></button>'
  ).join('')
  Array.from(viewbar.children).forEach(btn=>{
    btn.onclick=()=>{
      activeView=btn.dataset.view
      world.setView(activeView)
      Array.from(viewbar.children).forEach(b=>b.classList.toggle('chosen',b.dataset.view===activeView))
    }
  })
  dragHint.textContent=t('ပတ်လည်ကြည့်ရန် ဆွဲရွှေ့ပါ','Drag to look around · Scroll to zoom')
  if(hintDismissed)dragHint.classList.add('hidden')
}

function setStage(s){
  stage=app.dataset.stage=s
  $('language').hidden=s!=='home'
  $('language').style.display=s==='home'?'flex':'none'
  world.setShowLabels(s==='sky'&&labelsVisible)
  if(s!=='sky'){
    for(const b of tagPool){b.style.opacity='0';b.style.pointerEvents='none'}
  }
  renderViewBar()
}

function syncWishes(){
  visible=collection()
  world.setWishes(visible)
}

function home(){
  history.replaceState(null,'',location.pathname)
  arrival=false
  world.reset()
  setStage('home')
  syncWishes()
  $('language').innerHTML=icon('globe')+t('EN','မြန်မာ')
  center.innerHTML=
    '<div class="kicker">Happy New Year</div>'+
    '<div class="wrap"><div class="year">2027</div><span class="star" style="left:13%;top:4%">✦</span><span class="star" style="right:12%;bottom:10%">✦</span></div>'+
    '<h1>'+t('ကောင်းကင်တစ်ခုတည်းအောက်မှာ အတူဆုတောင်းကြမယ်','One sky, a thousand wishes')+'</h1>'+
    '<div class="row actions">'+
      '<button id="mine" class="gold">'+icon('lamp')+t('ဆုတောင်းမယ်','Make a wish')+'</button>'+
      '<button id="send">'+icon('mail')+t('ဆုတောင်းပို့မယ်','Send a wish')+'</button>'+
    '</div>'+
    '<button id="explore">✦ '+t('အားလုံးရဲ့ ဆုတောင်းတွေ ဖတ်မယ်','Explore the wish sky')+' →</button>'
  $('explore').onclick=()=>sky()
  $('mine').onclick=()=>form(false)
  $('send').onclick=()=>form(true)
  foot.innerHTML=
    '<div class="stat">'+icon('lamp')+'<div><b id="total"></b><small>'+t('လွှတ်တင်ပြီး မီးပုံးများ','Lanterns released')+'</small></div></div>'+
    '<div class="stat">'+icon('clock')+'<div><b id="time"></b><small id="caption"></small></div></div>'
  tick()
}

$('language').onclick=()=>{
  en=!en
  if(stage==='sky')sky()
  else home()
}

function tick(){
  const seconds=Math.ceil((mid-now())/1000)
  if($('time')){
    $('time').textContent=seconds>0?[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(i=>String(i).padStart(2,'0')).join(' : '):'2027'
    $('caption').textContent=seconds>0?t('နှစ်သစ်ကူးရန်','Until midnight · Myanmar'):t('မင်္ဂလာနှစ်သစ်ပါ','Happy New Year')
    $('total').textContent=count==null?'—':count.toLocaleString()
  }
  $('finale').textContent=['home','sky'].includes(stage)&&seconds<=10&&seconds>=-6?(seconds>0?seconds:t('မင်္ဂလာနှစ်သစ်ပါ','Happy New Year!')):''
}
setInterval(tick,300)

async function refresh(){
  try{
    const start=Date.now(),r=await fetch('/api/sky',{cache:'no-store'}),v=await r.json()
    offset=v.now-(start+Date.now())/2
    count=v.total
    shared=v.wishes||[]
    syncWishes()
    for(const e of v.events)if(!seen.has(e.id)){seen.add(e.id);if(e.id!==requestId||later)world.add(e.color)}
    if(seen.size>900)seen=new Set(v.events.map(e=>e.id))
  }catch{count=null}
  tick()
}
async function poll(){if(!document.hidden)await refresh();setTimeout(poll,3500+Math.random()*1000)}
poll()

function panel(html){
  center.innerHTML='<section class="panel"><button class="close" aria-label="Close" id="close">×</button>'+html+'</section>'
  $('close').onclick=home
}

function form(g,to=''){
  publish=false;gift=g;later=false;color=0;setStage('form')
  panel(
    '<h2>'+t(g?'ချစ်ရသူအတွက် ဆုတောင်း':'နှစ်သစ်ဆုတောင်း',g?'Send a wish':'Make a wish')+'</h2>'+
    '<form id="write">'+
      (g?'<input id="to" required maxlength="36" placeholder="'+t('လက်ခံသူအမည်','To')+'">':'')+
      '<input id="from" maxlength="36" placeholder="'+t('သင့်အမည် (မဖြည့်လည်းရပါတယ်)','Your name (optional)')+'">'+
      '<textarea required maxlength="200" id="message" placeholder="'+t('ဆုတောင်းစာလေး ရေးပါ…','Write your wish…')+'"></textarea>'+
      '<div id="colors" class="row">'+colors.map((c,i)=>'<button type="button" aria-label="'+['Gold','Ruby','Ivory','Blue','Rose'][i]+'" style="background:'+c+'" class="swatch '+(i?'':'active')+'"></button>').join('')+'</div>'+
      (now()<mid?'<div class="row options"><button type="button" class="active" id="now">'+t('အခုလွှတ်မယ်','Now')+'</button><button type="button" id="mid">'+t('မြန်မာညသန်းခေါင်','Myanmar midnight')+'</button></div>':'')+
      '<small>'+t(g?'လင့်ခ်ရသူတိုင်း စာဖတ်နိုင်ပါတယ်။':'ဆုတောင်းစာကို သင်ပဲ မြင်ရမှာပါ။',g?'Anyone with the link can read your wish.':'Only you can see your message.')+'</small>'+
      '<button class="gold">'+icon('lamp')+t('မီးပုံးထွန်းမယ်','Light my lantern')+'</button>'+
    '</form>'
  )
  if(!g){
    const help=$('write').querySelector('small')
    help.insertAdjacentHTML('beforebegin','<label class="opt"><input type="checkbox" id="publish">'+t('အများမြင်အောင် မျှဝေမယ်','Share anonymously in the sky')+'</label>')
    $('publish').onchange=e=>{
      publish=e.target.checked
      help.textContent=publish?t('စာကို လူတိုင်းဖတ်နိုင်ပါတယ်။ ကိုယ်ရေးအချက်အလက် မထည့်ပါနဲ့။','Anyone can read the message. Leave out personal details.'):t('ဆုတောင်းစာကို သင်ပဲ မြင်ရမှာပါ။','Only you can see your message.')
    }
  }
  if(g)$('to').value=to
  Array.from($('colors').children).forEach((b,i)=>b.onclick=()=>{$('colors').children[color].classList.remove('active');color=i;b.classList.add('active')})
  if($('mid'))for(const k of ['mid','now'])$(k).onclick=()=>{later=k==='mid';$('mid').classList.toggle('active',later);$('now').classList.toggle('active',!later)}
  $('write').onsubmit=e=>{
    e.preventDefault()
    const msg=$('message').value.trim(),dest=$('to')?.value.trim()||''
    if(!msg||g&&!dest)return
    data={msg,to:dest,from:$('from').value.trim(),color,place:0,en}
    requestId=crypto.randomUUID()
    ignite()
  }
}

function ignite(){
  setStage('light');world.show(color)
  center.innerHTML='<div id="touch"><p id="tip">'+t('မီးပုံးလေးကို ဖိထားပါ','Hold the lantern to light it')+'</p><button class="gold" id="go"></button></div><button class="close" style="top:0;right:5%" id="close">×</button>'
  $('close').onclick=home
  const touch=$('touch'),go=$('go');let lit=false,startY,timer
  go.textContent=t('နှိပ်ပြီး မီးထွန်းမယ်','Tap to light')
  function light(){
    if(stage!=='light')return
    lit=true;world.light()
    $('tip').textContent=t('အပေါ်သို့ ပွတ်ဆွဲပါ','Swipe up to release')
    go.textContent=later?t('သန်းခေါင်မှာ လွှတ်မယ်','Schedule for midnight'):t('လွှတ်တင်မယ်','Release lantern')
  }
  touch.onpointerdown=e=>{if(e.target===go)return;touch.setPointerCapture(e.pointerId);startY=e.clientY;if(!lit)timer=setTimeout(light,650)}
  touch.onpointercancel=()=>clearTimeout(timer)
  touch.onpointerup=e=>{clearTimeout(timer);if(lit&&startY-e.clientY>40)release()}
  go.onclick=()=>lit?release():light()
}

async function release(){
  if(stage!=='light')return
  setStage('wait');$('go').disabled=true;$('close').style.display='none'
  try{
    const r=await fetch('/api/sky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:requestId,color,later,wish:publish&&!gift?data.msg:undefined}),signal:AbortSignal.timeout(9000)})
    if(!r.ok)throw Error()
    const v=await r.json();later=v.at>now()
  }catch{
    setStage('light');$('close').style.display='';$('tip').textContent=t('လိုင်းမကောင်းပါ။ ပြန်ကြိုးစားပါ။','Connection failed. Try again.');$('go').disabled=false;return
  }
  refresh();center.innerHTML='';if(!later)world.fly();setTimeout(done,later?350:4700)
}

function link(){return location.origin+location.pathname+'#wish='+encodeURIComponent(JSON.stringify(data))}

function done(){
  world.reset();setStage('done')
  panel(
    '<h2>'+t(arrival?'သင့်အတွက် ဆုတောင်း':later?'သန်းခေါင်မှာ လွှတ်တင်ပါမယ်':'ဆုတောင်းလေး ပြည့်ဝပါစေ',arrival?'A wish for you':later?'Scheduled for midnight':'May your wish come true')+'</h2>'+
    '<p id="words"></p><small id="by"></small>'+
    (arrival?'<button class="gold" id="reply">'+t('ဆုတောင်းပြန်ပို့မယ်','Send a wish back')+'</button>':gift?'<button class="gold" id="share">'+t('လင့်ခ် မျှဝေမယ်','Share wish link')+'</button><button id="copy">'+t('လင့်ခ် ကူးမယ်','Copy link')+'</button>':'')+
    '<button id="save">'+t('ကတ်သိမ်းမယ်','Download card')+'</button>'+
    '<button class="gold" id="together">'+t('အားလုံးရဲ့ ဆုတောင်းတွေ ဖတ်မယ်','Explore the wish sky')+'</button>'+
    '<button id="back">'+t('ကောင်းကင်ဆီ ပြန်သွားမယ်','Back to the sky')+'</button>'
  )
  $('words').textContent=(data.to?data.to+' ♡\n':'')+data.msg
  $('by').textContent=data.from?'— '+data.from:''
  $('together').onclick=()=>{history.replaceState(null,'',location.pathname);arrival=false;sky()}
  $('back').onclick=home
  $('save').onclick=card
  if(arrival)$('reply').onclick=()=>{arrival=false;history.replaceState(null,'',location.pathname);form(true,data.from)}
  else if(gift){
    $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(link());$('copy').textContent=t('ကူးပြီးပါပြီ','Copied!')}catch{prompt('Wish link',link())}}
    $('share').onclick=async()=>{try{if(navigator.share)await navigator.share({title:'The Day 2027',url:link()});else $('copy').click()}catch(e){if(e.name!=='AbortError')$('copy').click()}}
  }
}

async function card(){
  const c=document.createElement('canvas'),g=c.getContext('2d')
  await document.fonts.ready
  c.width=1080;c.height=1350
  let drew=false
  try{
    const snap=world.snapshot()
    if(snap&&snap.width>0&&snap.height>0){
      const sr=snap.width/snap.height,dr=c.width/c.height
      let sx=0,sy=0,sw=snap.width,sh=snap.height
      if(sr>dr){sw=snap.height*dr;sx=(snap.width-sw)/2}
      else{sh=snap.width/dr;sy=(snap.height-sh)/2}
      g.drawImage(snap,sx,sy,sw,sh,0,0,c.width,c.height)
      drew=true
    }
  }catch{}
  if(!drew){
    const im=new Image();im.src='/0.webp';await im.decode()
    g.drawImage(im,0,0,1080,1350)
  }
  g.fillStyle='#030a2080';g.fillRect(0,0,1080,1350)
  g.textAlign='center';g.fillStyle='#ffe498';g.font='80px Royal';g.fillText('2027',540,210);g.font='34px Royal';g.fillText('The Day',540,1240)
  let lines=[],line='';g.font='38px Arial,Burma';g.fillStyle='#fff5d7'
  for(const {segment:s} of new Intl.Segmenter('my').segment($('words').textContent.replace(/\n+/g,'\n')+'\n'+$('by').textContent)){
    if(s==='\n'||g.measureText(line+s).width>820){lines.push(line);line=''}
    if(s!=='\n')line+=s
  }
  lines.push(line)
  const step=Math.min(72,810/lines.length)
  g.font=Math.min(38,step*.54)+'px Arial,Burma'
  lines.forEach((l,i)=>g.fillText(l,540,690+(i-(lines.length-1)/2)*step,860))
  const a=document.createElement('a');a.download='The-Day-2027.png';a.href=c.toDataURL();a.click()
}

function init(){
  try{
    if(!location.hash.startsWith('#wish='))return home()
    data=JSON.parse(decodeURIComponent(location.hash.slice(6)))
    if(![data.msg,data.from,data.to].every(s=>typeof s==='string'&&s.length<=200)||!Number.isInteger(data.color)||!colors[data.color])throw Error()
    if(data.place!==undefined&&![0,1,2].includes(data.place))throw Error()
    en=!!data.en;arrival=true;setStage('open');syncWishes();world.show(data.color);world.light()
    center.innerHTML='<div id="touch"><p id="tip">'+t('သင့်အတွက် ဆုတောင်းမီးပုံးလေး ရောက်နေပါတယ်','A lantern has arrived for you')+'</p><button class="gold" id="open">'+t('ဖွင့်ကြည့်မယ်','Open wish')+'</button></div>'
    $('open').onclick=done
  }catch{home()}
}
init()
addEventListener('hashchange',init)

function collection(){
  const greetings=[
    t('နှစ်သစ်မှာ ချစ်ရသူတွေနဲ့ ပြန်ဆုံနိုင်ပါစေ။','May this year bring you back to the people you miss.'),
    t('မိသားစုတိုင်း ကျန်းမာပျော်ရွှင်ကြပါစေ။','May every family enjoy good health and happiness.'),
    t('နေ့ရက်တိုင်း အပြုံးလေးတွေနဲ့ စတင်နိုင်ပါစေ။','May each morning bring a reason to smile.'),
    t('စိတ်ကူးထားတဲ့ အိပ်မက်လေးတွေ တကယ်ဖြစ်လာပါစေ။','May the dreams you hold close come true.'),
    t('အဝေးရောက်နေသူတိုင်း အိမ်ပြန်နိုင်ပါစေ။','May everyone far from home find their way back.'),
    t('နှစ်သစ်မှာ စိတ်ချမ်းသာ ကိုယ်ကျန်းမာပါစေ။','Wishing you a peaceful heart and good health.'),
    t('မိတ်ဆွေကောင်းတွေနဲ့ ဆုံတွေ့ရပါစေ။','May you find friends who make you feel at home.'),
    t('မြန်မာပြည်ကြီး အေးချမ်းပါစေ။','May there be peace across Myanmar.')
  ].map((wish,i)=>({wish,id:'day'+i,brand:true,color:[0,4,2,1,0,3,4,0][i]}))
  return shared.concat(greetings.slice(0,Math.max(0,8-shared.length)))
}

function sky(){
  syncWishes()
  setStage('sky')
  center.innerHTML=
    '<div class="skyhead"><h2>'+t('ဆုတောင်းကောင်းကင်','Wish sky')+'</h2><div>'+t('ဆုတောင်းစာဖတ်ဖို့ မီးပုံးလေးကို နှိပ်ပါ','Tap a floating lantern to read its wish')+'</div></div>'+
    '<div id="skybar">'+
      '<button id="leave">'+t('ပြန်ထွက်မယ်','Back')+'</button>'+
      '<button id="join" class="gold">'+icon('lamp')+t('ဆုတောင်းမယ်','Make a wish')+'</button>'+
      '<button id="toggleLabels" class="'+(labelsVisible?'chosen':'')+'">'+icon('tag')+'<span>'+t('စာတန်း','Labels')+'</span></button>'+
      '<button id="readAll">'+t('တစ်ခုချင်း ဖတ်မယ်','Read all')+'</button>'+
    '</div>'
  $('leave').onclick=home
  $('join').onclick=()=>form(false)
  $('toggleLabels').onclick=()=>{
    labelsVisible=!labelsVisible
    $('toggleLabels').classList.toggle('chosen',labelsVisible)
    world.setShowLabels(labelsVisible)
  }
  $('readAll').onclick=()=>{if(visible.length)readWish(0)}
  refresh()
}

function readWish(i){
  const w=visible[i]
  if(!w)return
  setStage('done')
  world.focusWish(i)
  panel(
    '<div class="mini" style="--tint:'+colors[w.color]+'"><i></i></div>'+
    '<p id="letter" dir="auto"></p>'+
    '<small></small>'+
    '<div class="row"><button id="prev" aria-label="Previous">←</button><button class="gold" id="next">'+t('နောက်တစ်ခု','Next wish')+' →</button></div>'+
    '<button id="returnSky">'+t('မီးပုံးတွေ ပြန်ကြည့်မယ်','Back to lanterns')+'</button>'+
    (w.brand?'':'<button id="report">'+t('မသင့်တော်သောစာကို တိုင်ကြားမယ်','Report and hide')+'</button>')
  )
  $('letter').textContent=w.wish
  center.querySelector('small').textContent='— '+(w.brand?'The Day':t('အမည်မဖော်လိုသူ','Anonymous'))
  $('prev').onclick=()=>readWish((i+visible.length-1)%visible.length)
  $('next').onclick=()=>readWish((i+1)%visible.length)
  $('close').onclick=$('returnSky').onclick=()=>sky()
  if(!w.brand)$('report').onclick=async()=>{
    if(!confirm(t('ဒီစာကို အများမြင်ကွင်းမှ ဖယ်ရှားရန် တိုင်ကြားမလား။','Report this wish and remove it from the shared sky?')))return
    try{
      const r=await fetch('/api/sky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:w.id,report:true})})
      if(!r.ok)throw Error()
      shared=shared.filter(x=>x.id!==w.id)
      sky()
    }catch{$('report').textContent=t('ပြန်ကြိုးစားပါ','Try again')}
  }
}
