import * as T from './three.js'
export function scene(canvas,now,mid,colors,boom){
 const ctx=canvas.getContext('2d'),rand=Math.random,pi=Math.PI,slow=matchMedia('(prefers-reduced-motion: reduce)').matches
 let w,h,renderer,object,mat,flame,active=false,lit=false,flight=0,color=0,last=0,next=0,fallback
 const space=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,50)
 camera.position.z=5
 function resize(){
 w=innerWidth;h=innerHeight;const ratio=Math.min(devicePixelRatio,1.6)
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0)
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer?.setSize(w,h,false)
 }
 resize();addEventListener('resize',resize)
 const sprites=colors.map(c=>{
 const b=document.createElement('canvas');b.width=b.height=128
 const g=b.getContext('2d'),grad=g.createRadialGradient(64,73,2,64,73,55)
 grad.addColorStop(0,'#fff9ae');grad.addColorStop(.25,c+'bb');grad.addColorStop(1,c+'00');g.fillStyle=grad;g.fillRect(0,0,128,128)
 const fire=g.createLinearGradient(0,40,0,87);fire.addColorStop(0,c);fire.addColorStop(.68,'#ffac3b');fire.addColorStop(1,'#ffffae')
 g.fillStyle=fire;g.beginPath();g.moveTo(50,81);g.lineTo(46,46);g.quadraticCurveTo(64,37,82,46);g.lineTo(78,81);g.quadraticCurveTo(64,91,50,81);g.fill()
 g.fillStyle='#fffac0';g.beginPath();g.ellipse(64,82,11,3,0,0,7);g.fill();return b
 })
 async function load(){
 try{
 const model=await (await fetch('/lantern.json')).json()
 
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(model.v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(model.uv,2));geo.setIndex(model.f);geo.computeVertexNormals()
 object=new T.Group();space.add(object)
 const paper=document.createElement('canvas');paper.width=1024;paper.height=512
 const g=paper.getContext('2d')
 g.fillStyle='#fff';g.fillRect(0,0,1024,512)
 for(let i=0;i<80000;i++){g.fillStyle='rgba(90,30,0,'+rand()*.18+')';g.fillRect(rand()*1024,rand()*512,1,rand()*5)}
 g.strokeStyle='#944720';g.lineWidth=3
 for(let y of [20,26,55,459,490,496]){g.beginPath();g.moveTo(0,y);g.lineTo(1024,y);g.stroke()}
 for(let i=0;i<32;i++){for(let y of [40,474]){g.save();g.translate(i*32,y);g.rotate(pi/4);g.strokeRect(-8,-8,16,16);g.restore()}}
 for(let i=0;i<8;i++){g.save();g.translate(i*128+64,257);g.strokeStyle='#b77631';for(let j=-2;j<=2;j++){g.save();g.rotate(j*.49);g.beginPath();g.moveTo(0,30);g.quadraticCurveTo(-32,-4,0,-50);g.quadraticCurveTo(32,-4,0,30);g.stroke();g.restore()}g.restore()}
 fallback=paper
 const surface=document.createElement('canvas')
 if(!surface.getContext('webgl2',{alpha:true,antialias:true}))return
 renderer=new T.WebGLRenderer({canvas:surface,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));canvas.after(renderer.domElement);resize()
 mat=new T.MeshStandardMaterial({map:new T.CanvasTexture(paper),side:T.DoubleSide,roughness:1})
 object.add(new T.Mesh(geo,mat))
 const rim=new T.Mesh(new T.TorusGeometry(.34,.014,8,64),new T.MeshBasicMaterial({color:0x763718}));rim.rotation.x=pi/2;rim.position.y=-.64;object.add(rim)
 flame=new T.PointLight(0xffd292,0,2.5);flame.position.y=-.49;object.add(flame)
 const wick=new T.Mesh(new T.SphereGeometry(.064),new T.MeshBasicMaterial({color:0xffffcf}));wick.position.y=-.065;wick.scale.y=2;flame.add(wick)
 space.add(new T.HemisphereLight(0xffefcf,0x997799,1.25))
 }catch{console.warn('Lantern graphics unavailable')}
 }
 let loaded=false
 function show(c){active=true;color=c;flight=0;lit=false;if(!loaded){loaded=true;load()}}
 function reset(){active=false;flight=0;renderer?.clear();}
 const lights=[],bursts=[]
 function add(c=0,initial=false){
 const x=rand(),side=x<.5?x*.54:.73+(x-.5)*.54
 lights.push({phase:rand()*7,x:initial?side:x,y:initial?rand()*.8:.78,s:initial?4+rand()**5*25:20+rand()*24,v:.014+rand()*.025,c,initial})
 if(lights.length>160)lights.shift()
 }
 for(let i=0;i<95;i++)add(0,true)
 function burst(x,y,r,time){
 const points=[]
 for(let i=0;i<110;i++){const a=rand()*2*pi,d=r*Math.sqrt(1-rand()**2);points.push([Math.cos(a)*d,Math.sin(a)*d,rand()])}
 bursts.push({x,y,points,time});boom()
 }
 function draw(ms){
 requestAnimationFrame(draw)
 if(ms-last<(slow?75:15))return
 const dt=Math.min(.08,(ms-last)/1000),time=ms/1000;last=ms
 ctx.clearRect(0,0,w,h)
 const elapsed=(now()-mid)/1000,party=elapsed>=0&&elapsed<90
 if(!slow&&time>next){
 const side=rand()<.5?.18:.82
 burst(side*w,(.16+rand()*.19)*h,Math.min(h*.145,w*.115),time)
 next=time+(party?.43:3.1)
 if(party)for(let i=0;i<6;i++)add(i%5)
 }
 ctx.globalCompositeOperation='lighter'
 for(let i=bursts.length-1;i>=0;i--){
 const b=bursts[i],age=time-b.time
 if(age>2.8){bursts.splice(i,1);continue}
 const expand=1-Math.exp(-age*2.2)
 for(const [x,y,f] of b.points){
 ctx.strokeStyle=f>.7?'#fff0b0':'#ff963d';ctx.globalAlpha=Math.max(0,1-age/(1.6+f*1.2))*(.6+.4*Math.sin(age*19+f*22)**2);ctx.lineWidth=1.4
 ctx.beginPath()
 for(let j=0;j<6;j++){const p=Math.max(0,age-j*.033),d=1-Math.exp(-p*2.2);ctx.lineTo(b.x+x*d,b.y+y*d+p*p*15)}
 ctx.stroke()
 }
 }
 for(let i=lights.length-1;i>=0;i--){
 const l=lights[i];if(!slow)l.y-=l.v*dt
 if(l.y<-.07){lights.splice(i,1);if(l.initial)add(0,true);continue}
 const s=l.s*(.56+l.y)*1.6*(w<650?.65:1)
 ctx.globalAlpha=.85;ctx.save();ctx.translate((l.initial&&document.getElementById('app').dataset.stage==='sky'?(l.phase/7):l.x)*w+Math.sin(time*.43+l.phase)*10,h*l.y);ctx.rotate(Math.sin(time*.7+l.phase)*.14);ctx.drawImage(sprites[l.c],-s,-s,2*s,2*s);ctx.restore()
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 if(!active)return
 const p=flight?Math.min(1,(ms-flight)/4400):0,x=w*(.5+Math.sin(time*.9)*.012+p*.09),y=h*(.426+.011*Math.sin(time*1.4)-p*.47),size=Math.min(h*.285,w*.5)*(1-.95*p)
 if(lit){const grad=ctx.createRadialGradient(x,y,0,x,y,size);grad.addColorStop(0,colors[color]+'bb');grad.addColorStop(1,colors[color]+'00');ctx.fillStyle=grad;ctx.fillRect(x-size,y-size,size*2,size*2)}
 if(!mat||!renderer||!flame){
 ctx.save();ctx.translate(x,y);ctx.scale(size/500,size/500);ctx.rotate(.07*Math.sin(time*1.8))
 ctx.save();ctx.beginPath();ctx.moveTo(-126,223);ctx.bezierCurveTo(-165,150,-193,-200,-140,-230);ctx.bezierCurveTo(-95,-251,95,-251,140,-230);ctx.bezierCurveTo(193,-200,165,150,126,223);ctx.quadraticCurveTo(0,268,-126,223);ctx.closePath();ctx.clip()
 const skin=ctx.createRadialGradient(0,185,10,0,165,425)
 skin.addColorStop(0,lit?'#fffbd7':'#bda28d');skin.addColorStop(.3,lit?'#ffbf5d':colors[color]);skin.addColorStop(.79,colors[color]);skin.addColorStop(1,'#772425')
 ctx.fillStyle=skin;ctx.fillRect(-180,-250,360,500)
 ctx.globalCompositeOperation='multiply'
 if(fallback){let u=(time*17)%512;ctx.drawImage(fallback,u,0,460,512,-180,-250,360,500)}
 const side=ctx.createLinearGradient(-170,0,170,0);side.addColorStop(0,'#773f29');side.addColorStop(.5,'#fff');side.addColorStop(1,'#8e4831');ctx.fillStyle=side;ctx.fillRect(-180,-250,360,500)
 ctx.restore()
 ctx.beginPath();ctx.ellipse(0,220,125,23,0,0,7);ctx.fillStyle=lit?'#ee7824':'#503221';ctx.fill();ctx.lineWidth=6;ctx.strokeStyle='#9e572a';ctx.stroke()
 if(lit){ctx.fillStyle='#fffbc1';ctx.shadowColor='#fff691';ctx.shadowBlur=18;ctx.beginPath();ctx.moveTo(-16,222);ctx.quadraticCurveTo(-14,204,7*Math.cos(time*8),174+6*Math.sin(time*17));ctx.quadraticCurveTo(31,241,-16,222);ctx.fill()}
 ctx.restore()
 }else{
 object.position.set((x-w/2)*3.64/h,(h/2-y)*3.64/h,0)
 object.rotation.set(-.26,time*.32,Math.sin(time*1.8)*.055)
 object.scale.setScalar(size*2.8/h);mat.color.set(colors[color]);mat.emissive.set(colors[color]);mat.emissiveIntensity=lit?.53:.04
 flame.visible=lit;flame.intensity=lit?1.45+Math.sin(time*17)*.14:0
 renderer.render(space,camera)
 }
 }
 requestAnimationFrame(draw)
 return {show,reset,add,light(){lit=true},fly(){flight=performance.now();if(!slow)burst(w*.5,h*.26,h*.21,flight/1000)}}
}
