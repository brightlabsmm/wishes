// Loaded under this script's own per-deploy version, so a browser never pairs it with an older world.js.
const {scene}=await import('./world.js'+new URL(import.meta.url).search)
const $=id=>document.getElementById(id), app=$('app'),mid=Date.parse('2027-01-01T00:00:00+06:30')
const paths={lamp:'M5 4Q12 1 19 4L17 17Q12 19 7 17Z M5 5Q12 8 19 5M7 15Q12 13 17 15M10 6L11 14M14 6L13 14M12 18V23M9 18V21M15 18V21',mail:'M2 5H22V19H2ZM2 6L12 13L22 6',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12H22M12 2Q3 12 12 22Q21 12 12 2',mute:'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',sound:'M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6V12L16 14'}
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55"><path d="'+paths[k]+'"/></svg>'
app.innerHTML='<div id="land"></div><div id="veil"></div><canvas id="fx"></canvas><header><div class="brand">'+icon('lamp')+'The Day</div><div class="row"><button id="audio" class="round" aria-label="Sound">'+icon('sound')+'</button></div></header><div id="center"></div><footer></footer><div id="finale"></div>'
// Shwedagon (2.webp) is the only location.
const place=2
let data={},color=0,later=false,offset=0,count=null,enabled=true,seen=new Set(),requestId,arrival=false,stage='home'
const now=()=>Date.now()+offset,center=$('center'),foot=document.querySelector('footer')
// Background music: one song that starts over when it ends. Browsers only allow sound after the first tap or key press.
const music=new Audio('/music.mp3');music.loop=true;music.preload='none';music.volume=.6
let started=false
const tune=()=>{started=true;if(enabled)music.play().catch(()=>{});else music.pause()}
$('audio').onclick=()=>{enabled=!enabled;$('audio').innerHTML=icon(enabled?'sound':'mute');tune()}
for(const k of ['pointerdown','keydown'])addEventListener(k,tune,{once:true})
// The song stops when the page is put in the background and carries on when it comes back.
document.addEventListener('visibilitychange',()=>{if(document.hidden)music.pause();else if(started)tune()})
const colors=['#ff922d','#fa4440','#ffecd0','#519afa','#ff88b1']
const world=scene($('fx'),now,mid,colors)
function setStage(s){stage=app.dataset.stage=s}
function locationView(){$('land').style.backgroundImage='url(/'+place+'.webp)'}
// pool: every wish received so far, by id. visible: the sky's list, in a fixed order. start: where in that list the sky begins.
let shared=[],visible=[],start=0
const pool=new Map()
// Each screen has its own address: / is home, /wish the form and /wishes the wish sky.
// While init() is choosing the screen from the address, the address is left alone.
let routing=false
function go(path){if(!routing&&(location.pathname!==path||location.hash))history[location.pathname===path?'replaceState':'pushState'](null,'',path)}
function home(){
 go('/')
 arrival=false;world.reset();setStage('home');locationView()
 center.innerHTML='<div class="kicker">Happy New Year</div><div class="wrap"><div class="year">2027</div><span class="star" style="left:13%;top:4%">✦</span><span class="star" style="right:12%;bottom:10%">✦</span></div><h1>'+'ကောင်းကင်တစ်ခုတည်းအောက်မှာ အတူဆုတောင်းကြမယ်'+'</h1><div class="row actions"><button id="mine" class="gold">'+icon('lamp')+'ဆုတောင်းမယ်'+'</button></div>'
 center.insertAdjacentHTML('beforeend','<button id="explore">✦ '+'အားလုံးရဲ့ ဆုတောင်းတွေ ဖတ်မယ်'+' →</button>')
 $('explore').onclick=()=>sky()
 $('mine').onclick=()=>form()
 foot.innerHTML='<div class="stat">'+icon('lamp')+'<div><b id="total"></b><small>'+'လွှတ်တင်ပြီး မီးပုံးများ'+'</small></div></div><div class="stat">'+icon('clock')+'<div><b id="time"></b><small id="caption"></small></div></div>'
 tick()
}
function tick(){
 const seconds=Math.ceil((mid-now())/1000)
 if($('time')){
 $('time').textContent=seconds>0?[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(i=>String(i).padStart(2,'0')).join(' : '):'2027'
 $('caption').textContent=seconds>0?'နှစ်သစ်ကူးရန်':'မင်္ဂလာနှစ်သစ်ပါ'
 $('total').textContent=count==null?'—':count.toLocaleString()
 }
 $('finale').textContent=['home','sky'].includes(stage)&&seconds<=10&&seconds>=-6?(seconds>0?seconds:'မင်္ဂလာနှစ်သစ်ပါ'):''
}
setInterval(tick,300)
async function refresh(){
 try{
 const start=Date.now(),r=await fetch('/api/sky',{cache:'no-store'}),v=await r.json()
 offset=v.now-(start+Date.now())/2;count=v.total
 const empty=!shared.length
 // Once there are more wishes than one reply carries, each reply brings a different mix, so they are collected.
 for(const w of v.wishes||[])pool.set(w.id,w)
 shared=[...pool.values()]
 // A sky opened before any wish had loaded is redrawn once they arrive.
 if(stage==='sky'){updateSky();if(empty&&shared.length)paintSky()}
 for(const e of v.events)if(!seen.has(e.id)){seen.add(e.id);if(e.id!==requestId||later)world.add(e.color)}
 if(seen.size>900)seen=new Set(v.events.map(e=>e.id))
 }catch{count=null}
 tick()
}
async function poll(){if(!document.hidden)await refresh();setTimeout(poll,3500+Math.random()*1000)}poll()
function panel(html,kind=''){center.innerHTML='<section class="panel '+kind+'"><button class="close" aria-label="Close" id="close">×</button>'+html+'</section>';$('close').onclick=home}
// Wishing closed when 2 January 2027 began (Myanmar time). From then on the wish buttons show a notice instead of
// the form; the sky stays open for reading. The API refuses new wishes from the same moment.
const closes=Date.parse('2027-01-02T00:00:00+06:30')
function ended(){
 go('/');world.reset();setStage('done')
 panel('<h2>'+'ဆုတောင်းချိန် ပြီးဆုံးပါပြီ'+'</h2><div class="wish"><p id="words" dir="auto"></p></div><div class="acts"><button class="gold" id="together">'+'အားလုံးရဲ့ ဆုတောင်းတွေ ဖတ်မယ်'+'</button></div>','result')
 $('words').textContent='၂၀၂၇ နှစ်သစ်အတွက် ဆုတောင်းလွှတ်တင်ချိန် ကုန်ဆုံးသွားပါပြီ။ အားလုံးရဲ့ ဆုတောင်းတွေကိုတော့ ဆက်လက်ဖတ်ရှုနိုင်ပါတယ်။'
 $('together').onclick=()=>sky()
}
function form(to=''){
 if(now()>=closes)return ended()
 go('/wish')
 // Each lantern gets one of the five colours at random.
 later=false;color=Math.floor(Math.random()*colors.length);setStage('form')
 const optional=' placeholder="'+'မဖြည့်လည်းရပါတယ်'+'"'
 const field=(id,label,control)=>'<div class="field"><label for="'+id+'">'+label+'</label>'+control+'</div>'
 panel('<h2>'+'နှစ်သစ်ဆုတောင်း'+'</h2><form id="write" novalidate>'
 +'<div class="pair">'+field('to','လက်ခံသူအမည်','<input id="to" maxlength="36" autocomplete="off"'+optional+'>')+field('from','သင့်အမည်','<input id="from" maxlength="36" autocomplete="off"'+optional+'>')+'</div>'
 +field('message','ဆုတောင်းစာ','<textarea maxlength="600" id="message" aria-required="true" placeholder="'+'ဆုတောင်းစာလေး ရေးပါ…'+'"></textarea><span id="count" aria-hidden="true">0/600</span>')
 // Every wish is shared in the sky, and the finished popup gives a link to send it to someone.
 +''
 +'<p id="hint" role="alert"></p><button class="gold">'+icon('lamp')+'မီးပုံးထွန်းမယ်'+'</button></form>')
 $('to').value=to
 $('write').oninput=()=>{$('count').textContent=$('message').value.length+'/600';$('hint').textContent='';for(const id of ['to','message'])$(id).removeAttribute('aria-invalid')}
 $('write').onsubmit=e=>{e.preventDefault();const msg=$('message').value.trim(),dest=$('to').value.trim(),missing=msg?'':'message'
 if(missing){
 $('hint').textContent='ဆုတောင်းစာလေး ရေးပေးပါ။'
 $(missing).setAttribute('aria-invalid','true');$(missing).focus();return}
 data={msg,to:dest,from:$('from').value.trim(),color,place};requestId=crypto.randomUUID();ignite()}
}
function ignite(){
 setStage('light');world.show(color)
 // One tap lights the lantern and sends it up; the tip line is only used for a failed send.
 center.innerHTML='<div id="touch"><p id="tip" role="alert"></p><button class="gold" id="go">'+'မီးထွန်းပြီး လွှတ်တင်မယ်'+'</button></div><button class="close" style="top:0;right:5%" id="close">×</button>'
 $('close').onclick=home
 $('go').onclick=()=>{if(stage!=='light')return;$('go').disabled=true;world.light();setTimeout(release,900)}
}
async function release(){
 if(stage!=='light')return;setStage('wait');$('go').disabled=true;$('close').style.display='none'
 try{
 const r=await fetch('/api/sky',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:requestId,color,later,wish:data.msg,to:data.to||undefined,from:data.from||undefined}),signal:AbortSignal.timeout(9000)})
 if(!r.ok)throw Error()
 const v=await r.json();later=v.at>now()
 }catch{setStage('light');$('close').style.display='';$('tip').textContent='လိုင်းမကောင်းပါ။ ပြန်ကြိုးစားပါ။';$('go').disabled=false;return}
 refresh();center.innerHTML='';if(!later)world.fly();setTimeout(done,later?350:4700)
}
function link(){return location.origin+'/#wish='+encodeURIComponent(JSON.stringify(data))}
function done(){
 world.reset();setStage('done')
 // One gold action per view: reply to a received wish, otherwise share the link to your own.
 const lead=arrival?'<button class="gold" id="reply">'+'ဆုတောင်းပြန်ပို့မယ်'+'</button>':'<button class="gold" id="share">'+'လင့်ခ် မျှဝေမယ်'+'</button>'
 panel('<h2>'+(arrival?'သင့်အတွက် ဆုတောင်း':later?'သန်းခေါင်မှာ လွှတ်တင်ပါမယ်':'ဆုတောင်းလေး ပြည့်ဝပါစေ')+'</h2><div class="wish"><p id="words" dir="auto"></p><small id="by"></small></div><div class="acts">'+lead+'<button id="together">'+'အားလုံးရဲ့ ဆုတောင်းတွေ ဖတ်မယ်'+'</button></div>','result')
 $('words').textContent=(data.to?data.to+' ♡\n':'')+data.msg;$('by').textContent=data.from?'— '+data.from:''
 $('together').onclick=()=>{history.replaceState(null,'',location.pathname);arrival=false;sky()}
 if(arrival)$('reply').onclick=()=>{arrival=false;history.replaceState(null,'',location.pathname);form(data.from)}
 else{
 // Share sheet where the device has one; otherwise the link is copied and the button says so.
 const copy=async()=>{try{await navigator.clipboard.writeText(link());$('share').textContent='ကူးပြီးပါပြီ'}catch{prompt('Wish link',link())}}
 $('share').onclick=async()=>{try{if(navigator.share)await navigator.share({title:'The Day 2027',url:link()});else await copy()}catch(e){if(e.name!=='AbortError')await copy()}}
 }
}
function init(){
 try{
 if(stage==='wait')return
 if(!location.hash.startsWith('#wish=')){
  const path=location.pathname
  routing=true
  try{home();if(path==='/wishes')sky();else if(path==='/wish')form()}finally{routing=false}
  return
 }
 data=JSON.parse(decodeURIComponent(location.hash.slice(6)))
 if(![data.msg,data.from,data.to].every(s=>typeof s==='string'&&s.length<=600)||![0,1,2].includes(data.place)||!Number.isInteger(data.color)||!colors[data.color])throw Error()
 arrival=true;locationView();setStage('open');world.show(data.color);world.light()
 center.innerHTML='<div id="touch"><p id="tip">'+'သင့်အတွက် ဆုတောင်းမီးပုံးလေး ရောက်နေပါတယ်'+'</p><button class="gold" id="open">'+'ဖွင့်ကြည့်မယ်'+'</button></div>';$('open').onclick=done
 }catch{home()}
}

function collection(){
 const greetings=[
 'နှစ်သစ်မှာ ချစ်ရသူတွေနဲ့ ပြန်ဆုံနိုင်ပါစေ။',
 'မိသားစုတိုင်း ကျန်းမာပျော်ရွှင်ကြပါစေ။',
 'နေ့ရက်တိုင်း အပြုံးလေးတွေနဲ့ စတင်နိုင်ပါစေ။',
 'စိတ်ကူးထားတဲ့ အိပ်မက်လေးတွေ တကယ်ဖြစ်လာပါစေ။',
 'အဝေးရောက်နေသူတိုင်း အိမ်ပြန်နိုင်ပါစေ။',
 'နှစ်သစ်မှာ စိတ်ချမ်းသာ ကိုယ်ကျန်းမာပါစေ။',
 'မိတ်ဆွေကောင်းတွေနဲ့ ဆုံတွေ့ရပါစေ။',
 'မြန်မာပြည်ကြီး အေးချမ်းပါစေ။'
 ].map((wish,i)=>({wish,id:'day'+i,brand:true,color:[0,4,2,1,0,3,4,0][i]}))
 return shared.concat(greetings.slice(0,Math.max(0,8-shared.length)))
}
function sky(keep=false){
 go('/wishes');setStage('sky');world.reset()
 // Coming back from a letter or resizing keeps the same wishes; a fresh visit starts with your own wish, if you sent one.
 if(keep){if($('field'))start=windowStart()}
 else{visible=collection();start=Math.max(0,requestId?visible.findIndex(w=>w.id===requestId):0)}
 center.innerHTML='<div class="skyhead"><h2>'+'ဆုတောင်းကောင်းကင်'+'</h2><div>'+'ဆုတောင်းစာဖတ်ဖို့ မီးပုံးလေးကို နှိပ်ပါ'+'</div></div><div id="field"></div><div id="skybar"><button id="leave">'+'ပြန်ထွက်မယ်'+'</button><button id="join" class="gold">'+icon('lamp')+'ဆုတောင်းမယ်'+'</button></div>'
 $('leave').onclick=home;$('join').onclick=()=>form()

 // The sky scrolls without a scrollbar: dragging, the wheel and the arrow keys move every lantern along its climb.
 const field=$('field');let y=null,dragged=false,last=0
 field.onwheel=e=>{e.preventDefault();scrollSky(e.deltaMode?e.deltaY*32:e.deltaY)}
 field.onpointerdown=e=>{y=e.clientY;dragged=false;last=0;owed=0}
 field.onpointermove=e=>{
  if(y===null)return
  const d=y-e.clientY
  if(!dragged){if(Math.abs(d)<8)return;dragged=true;try{field.setPointerCapture(e.pointerId)}catch{}}
  y=e.clientY;last=d;moveSky(d)
 }
 // Letting go keeps the lanterns coasting a little in the direction of the drag.
 field.onpointerup=field.onpointercancel=()=>{if(dragged&&y!==null)scrollSky(last*8);y=null}
 // A drag that ends on a lantern must not open its wish.
 field.addEventListener('click',e=>{if(dragged){dragged=false;e.stopPropagation();e.preventDefault()}},true)
 paintSky();refresh()
}
// Moves every lantern up by px (down when negative) by shifting where it is in its climb.
function moveSky(px){
 const field=$('field');if(!field)return
 for(const b of field.children){
  const a=b.getAnimations().find(a=>a.animationName==='ascend')
  if(!a||a.currentTime==null)continue
  const d=a.effect.getTiming().duration
  // Every climb starts `laps` laps in (see paintSky), so there is room to wind it back.
  a.currentTime+=px/(field.clientHeight+b.offsetHeight)*d
 }
 // A lantern that crossed the top or bottom edge now carries the next or the previous wish.
 for(const b of field.children)fill(b)
}
// Wheel, keys and the end of a drag ease the movement in over a few frames.
let owed=0,gliding=false
function scrollSky(px){
 owed+=px
 if(gliding)return
 gliding=true
 requestAnimationFrame(function step(){
  const s=Math.abs(owed)<1?owed:owed*.2
  owed-=s;moveSky(s)
  if(owed&&stage==='sky')requestAnimationFrame(step);else{owed=0;gliding=false}
 })
}
addEventListener('keydown',e=>{
 const px=stage==='sky'&&{ArrowDown:90,ArrowUp:-90,PageDown:420,PageUp:-420}[e.key]
 if(px){e.preventDefault();scrollSky(px)}
})
// Who a wish in the sky is signed by: the writer's name when they gave one.
function signer(w){return w.brand?'The Day':w.from||'အမည်မဖော်လိုသူ'}
function capacity(){return innerWidth<760?6:8}
// Ten lantern shapes for the wish sky. body: outline, lines: drawn pattern, rim: glowing mouth [cx,cy,rx],
// logo: y of The Day mark on the five that carry it, extra: caps, roofs and tassels.
const lanterns=[
 {body:'M9 24Q9 4 30 4Q51 4 51 24L44 71Q30 77 16 71Z',lines:'M10 27Q30 34 50 27M15 62Q30 67 45 62',rim:[30,72,13],logo:47},
 {body:'M13 11Q30 3 47 11V70Q30 77 13 70Z',lines:'M13 22Q30 28 47 22M13 34Q30 40 47 34M13 46Q30 52 47 46M13 58Q30 64 47 58',rim:[30,71,15]},
 {body:'M30 8C48 8 56 24 56 40C56 56 48 72 30 72C12 72 4 56 4 40C4 24 12 8 30 8Z',lines:'M19 11Q7 40 19 69M41 11Q53 40 41 69',rim:[30,72,9],logo:45,extra:'<rect class="cap" x="21" y="4" width="18" height="5" rx="1.5"/><path class="ink" d="M30 76V83M26 77V82M34 77V82"/>'},
 {body:'M30 73C10 56 4 40 6 24C8 8 25 6 30 19C35 6 52 8 54 24C56 40 50 56 30 73Z',lines:'M30 54C21 46 17 38 18 30C20 22 28 22 30 30C32 22 40 22 42 30C43 38 39 46 30 54Z',rim:[30,71,5]},
 {body:'M16 5H44L55 22L48 71Q30 76 12 71L5 22Z',lines:'M5 22H55M10 61Q30 66 50 61M16 5L5 22M44 5L55 22',rim:[30,72,15],logo:46},
 {body:'M7 36Q5 14 17 9Q24 18 30 6Q36 18 43 9Q55 14 53 36Q50 62 30 73Q10 62 7 36Z',lines:'M30 6Q19 40 30 73Q41 40 30 6M17 9Q13 50 30 73M43 9Q47 50 30 73',rim:[30,71,6]},
 {body:'M13 18H47L44 71Q30 76 16 71Z',lines:'M14 27H46M16 62Q30 66 44 62',rim:[30,72,13],logo:48,extra:'<path class="skin" d="M30 3L53 18H7Z"/><path class="dark" d="M30 3L53 18H7Z"/><path class="ink" d="M30 3V0"/>'},
 {body:'M30 4L54 28L43 71Q30 76 17 71L6 28Z',lines:'M6 28H54M30 4L20 28L24 73M30 4L40 28L36 73',rim:[30,72,12]},
 {body:'M30 4C50 4 56 22 50 40L41 71Q30 76 19 71L10 40C4 22 10 4 30 4Z',lines:'M12 44Q30 50 48 44M18 64Q30 68 42 64',rim:[30,72,10],logo:33},
 {body:'M30 8L37.6 27.5L58.5 28.7L42.4 42L47.6 62.3L30 51L12.4 62.3L17.6 42L1.5 28.7L22.4 27.5Z',lines:'M30 8V38M58.5 28.7L30 38M47.6 62.3L30 38M12.4 62.3L30 38M1.5 28.7L30 38',rim:[30,38,5],extra:'<path class="ink" d="M30 8V1"/>'}
]
function lantern(n){
 const l=lanterns[n%lanterns.length],[x,y,r]=l.rim
 return '<svg class="lamp" viewBox="0 0 60 84" aria-hidden="true"><defs><radialGradient id="lampGlow" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffc85e" stop-opacity=".8"/><stop offset=".85" stop-color="#ffc85e" stop-opacity="0"/></radialGradient><linearGradient id="lampShade" x2="0" y2="1"><stop offset="0" stop-color="#3a1206" stop-opacity=".34"/><stop offset=".45" stop-color="#3a1206" stop-opacity="0"/></linearGradient></defs>'
 +(l.extra||'')+'<path class="skin" d="'+l.body+'"/><path fill="url(#lampGlow)" d="'+l.body+'"/><path fill="url(#lampShade)" d="'+l.body+'"/><path class="ink" d="'+l.lines+'"/>'
 +'<ellipse class="rim" cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+Math.max(2.5,r*.3)+'"/>'
 +(l.logo?'<g class="mark"><path transform="translate(23.5 '+(l.logo-21)+') scale(.54)" d="'+paths.lamp+'"/><text x="30" y="'+(l.logo+5)+'" text-anchor="middle" textLength="35" lengthAdjust="spacingAndGlyphs">The Day</text></g>':'')+'</svg>'
}
// Puts one wish on a lantern. Its place in the order (seq) also picks which of the ten designs it wears,
// so a wish looks the same when it is scrolled back to.
function dress(b,w,seq){
 b.dataset.id=w.id;b.dataset.seq=seq;b.style.setProperty('--tint',colors[w.color])
 b.firstElementChild.outerHTML=lantern(mod(seq,lanterns.length))
 b.querySelector('strong').textContent=w.wish
 b.querySelector('small').textContent=signer(w)
}
// The sky is one endless list in a fixed order. Each lantern has a rank (its turn within a lap), and every lap of
// its climb moves it `lamps` places along the list. So scrolling back brings the same wishes back, and the list
// starts again only after its last wish. laps: the head start every climb gets, so it can also be wound backwards.
const laps=10000,mod=(n,m)=>((n%m)+m)%m
let lamps=0
// A lantern's place in the order, counted from where this sky started.
function spot(b){
 const a=b.getAnimations().find(a=>a.animationName==='ascend'),lap=a?a.effect.getComputedTiming().currentIteration:null
 return ((lap??laps)-laps)*lamps+ +b.dataset.rank
}
function fill(b,force){
 const seq=spot(b)
 if(force||b.dataset.seq!==String(seq))dress(b,visible[mod(seq+start,visible.length)],seq)
}
// The list position of the lantern that entered first, so a redrawn sky shows the same wishes.
function windowStart(){
 const all=[...($('field')?.children||[])]
 return all.length?mod(Math.min(...all.map(spot))+start,visible.length):start
}
function paintSky(){
 const field=$('field'),size=capacity()
 if(!field)return
 field.replaceChildren()
 // Lanterns rise in lanes without stopping: each lane holds `per` lanterns spaced evenly along the climb.
 // All climb at one speed, which keeps them in order; each lane starts a different fraction of a gap along.
 const per=innerHeight<=480?2:size===6?3:2,lanes=size/per,speed=28
 const phase=j=>(Math.floor(j/lanes)+[0,.5,.25,.75][j%lanes%4])/per+.01
 field.style.setProperty('--rise',field.clientHeight+'px')
 lamps=Math.min(size,visible.length)
 // The lantern furthest along its climb entered first, so it carries the earliest wish.
 const order=Array.from({length:lamps},(_,j)=>j).sort((a,b)=>phase(b)-phase(a))
 for(let j=0;j<lamps;j++){
 const b=document.createElement('button'),lane=j%lanes
 b.className='floating';b.style.left=lane*100/lanes+'%';b.style.width=100/lanes+'%'
 b.dataset.rank=order.indexOf(j)
 b.style.setProperty('--speed',speed+'s');b.style.setProperty('--delay',-phase(j)*speed+'s');b.style.setProperty('--sway',-j*1.77+'s')
 b.innerHTML='<i></i><span><strong dir="auto"></strong><small></small></span>'
 b.onclick=()=>readWish(Math.max(0,visible.findIndex(w=>w.id===b.dataset.id)))
 // Each time a lantern leaves the top it comes back carrying the next wish in the list.
 b.onanimationiteration=e=>{if(e.animationName==='ascend')fill(b)}
 field.append(b)
 }
 // The head start: a climb cannot be wound back past its own beginning, so each one begins `laps` laps in.
 for(const b of field.children){const a=b.getAnimations().find(a=>a.animationName==='ascend');if(a)a.currentTime=laps*speed*1000}
 for(const b of field.children)fill(b,true)
}
// With reduced motion the lanterns stand still, so the sky turns to the next set of wishes by itself.
setInterval(()=>{
 const field=$('field')
 if(stage!=='sky'||!field||document.hidden||!matchMedia('(prefers-reduced-motion: reduce)').matches||field.querySelector(':hover,:focus-visible'))return
 start+=lamps;for(const b of field.children)fill(b,true)
},12000)
// New wishes join the end of the list. The list is re-anchored on a lantern in view, so the order carries on unbroken.
function updateSky(){
 const b=$('field')?.firstElementChild,next=collection()
 if(b&&b.dataset.seq){const i=next.findIndex(w=>w.id===b.dataset.id);if(i>=0)start=i-+b.dataset.seq}
 visible=next
}
function readWish(i){
 const w=visible[i];start=windowStart();setStage('done')
 // A wish opens as a letter sliding out of a The Day envelope.
 panel('<div class="mail"><div class="flap"></div><div class="back"></div><article class="letter"><p id="dear" dir="auto"></p><p id="letter" dir="auto"></p><small id="author"></small></article><div class="front"><span class="brand">'+icon('lamp')+'The Day</span></div></div>'
 +'<button class="gold" id="returnSky">'+'မီးပုံးတွေ ပြန်ကြည့်မယ်'+'</button>','post')
 $('dear').textContent=w.to?w.to+' ♡':'';$('letter').textContent=w.wish
 $('author').textContent='— '+signer(w)
 $('close').onclick=$('returnSky').onclick=()=>sky(true)
}
addEventListener('resize',()=>{if(stage==='sky')sky(true)})
// Started last: a direct visit to /wishes draws the sky at once, which needs everything above.
init();addEventListener('hashchange',init);addEventListener('popstate',init)
