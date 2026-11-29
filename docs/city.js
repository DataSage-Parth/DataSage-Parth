'use strict';
const $=id=>document.getElementById(id),c=$('world'),ctx=c.getContext('2d'),mc=$('map'),m=mc.getContext('2d');
const WORLD=1200,roads=[180,600,1020],blocks=[{x:285,y:300,w:210,d:200,h:100,name:'VIVAVAULT',color:'#f2b58a',id:0},{x:705,y:300,w:210,d:200,h:67,name:'AFTERCOMPILE',color:'#77aaa6',id:1},{x:285,y:720,w:210,d:200,h:56,name:'TRAILSYNC',color:'#b18a58',id:2},{x:705,y:720,w:210,d:200,h:105,name:'DATAPOCALYPSE',color:'#d47787',id:3}];
const missions=[
{name:'VivaVault',district:'ART DECO / STUDENT DISTRICT',x:390,y:540,tag:'01 / THE STUDENT NETWORK',desc:'A student-built platform for IIT Madras BS viva preparation. Curated questions and subject-wise resources bring scattered information together.',task:'Collect the three resource packages around the university.',url:'https://vivavault.vercel.app/',items:[[260,550],[390,250],[540,455]]},
{name:'Aftercompile',district:'GARAGE DISTRICT',x:810,y:540,tag:'02 / SHIP WITHOUT FEAR',desc:'An application auditing project. Find the unsafe code before shipping to production.',task:'Complete a short security review at the dockside terminal.',url:'https://github.com/DataSage-Parth/Aftercompile'},
{name:'TrailSync',district:'TRAILSIDE PARK',x:390,y:960,tag:'03 / THE LONG WAY HOME',desc:'A full-stack trekking management application with user roles, bookings and background jobs.',task:'Travel to the pickup point, then deliver the manifest to the trail office.',url:'https://github.com/DataSage-Parth/TrailSync',items:[[220,900],[540,1020]]},
{name:'Datapocalypse',district:'NEON FM DISTRICT',x:810,y:960,tag:'04 / LIVE ON AIR',desc:'A YouTube channel sharing technical education and practical project guidance.',task:'Visit the broadcast antenna and bring the radio signal online.',url:'https://www.youtube.com/@Datapocalypse-01',items:[[1000,850]]}
];
let save={done:[],rp:0,char:'jason'};try{const s=JSON.parse(localStorage.getItem('datasage-city-v2'));if(s&&Array.isArray(s.done)){save.done=[...new Set(s.done.filter(n=>Number.isInteger(n)&&n>=0&&n<4))];save.rp=save.done.length*250;save.char=s.char==='lucia'?'lucia':'jason'}}catch{}
const store=()=>{try{localStorage.setItem('datasage-city-v2',JSON.stringify(save))}catch{}};
let player={x:180,y:600,dir:1},car={x:225,y:610},driving=false,active=null,keys=new Set(),last=0,time=0,started=false,toastTimer=0,W=0,H=0,dpr=1,scale=1,camera={x:300,y:600};
// Collision geometry is defined in world coordinates, independent of the camera.
const WALK_RADIUS=15, CAR_RADIUS=25;
function canOccupy(x,y,r=WALK_RADIUS){
  if(x-r<85||x+r>WORLD-20||y-r<20||y+r>WORLD-20)return false;
  return !blocks.some(b=>{
    const cx=Math.max(b.x,Math.min(x,b.x+b.w)),cy=Math.max(b.y,Math.min(y,b.y+b.d));
    return (x-cx)**2+(y-cy)**2<=r*r;
  });
}
function moveEntity(entity,dx,dy,r){
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
  for(let i=0;i<steps;i++){
    const x=entity.x+dx/steps,y=entity.y+dy/steps;
    if(canOccupy(x,y,r)){entity.x=x;entity.y=y;continue}
    if(canOccupy(x,entity.y,r))entity.x=x;
    if(canOccupy(entity.x,y,r))entity.y=y;
  }
}
function findExit(x,y){
  for(const distance of [43,55,72]){
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,nx=x+Math.cos(angle)*distance,ny=y+Math.sin(angle)*distance;
      if(canOccupy(nx,ny,WALK_RADIUS))return {x:nx,y:ny};
    }
  }
  return null;
}
// A roof can overlap the avatar's projection without a physical collision.
// Fade the roof and walls only when the avatar is genuinely behind the building.
function insidePolygon(p,vertices){
  let inside=false;
  for(let i=0,k=vertices.length-1;i<vertices.length;k=i++){
    const a=vertices[i],b=vertices[k];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
function obscuresPlayer(b){
  if(player.x>=b.x+b.w||player.y>=b.y+b.d)return false;
  const {x,y,w,d,h}=b;
  const z=h+(b.id===3?55:20);
  const silhouette=[iso(x,y,z),iso(x+w,y,z),iso(x+w,y),iso(x+w,y+d),iso(x,y+d),iso(x,y+d,z)];
  return [0,12,30].some(height=>insidePolygon(iso(player.x,player.y,height),silhouette));
}
function drawPlayerIndicator(){
  const p=iso(player.x,player.y,driving?28:47);
  ctx.save();ctx.beginPath();ctx.moveTo(p[0]-5,p[1]-5);ctx.lineTo(p[0]+5,p[1]-5);ctx.lineTo(p[0],p[1]+2);ctx.closePath();ctx.fillStyle='#fff0b5';ctx.fill();ctx.strokeStyle='#38233f';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
}
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=c.clientWidth;H=c.clientHeight;c.width=W*dpr;c.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.max(.36,Math.min(.85,W/1250,H/830));}window.addEventListener('resize',resize);resize();
function iso(x,y,z=0){return [W/2+((x-camera.x)-(y-camera.y))*.866*scale,H*.52+((x-camera.x)+(y-camera.y))*.43*scale-z*scale]}
function poly(points,fill,stroke){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}}
function ground(x,y,w,h,color,stroke){poly([iso(x,y),iso(x+w,y),iso(x+w,y+h),iso(x,y+h)],color,stroke)}
function line(a,b,color,width=1){ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function label(x,y,z,s,color='#ffdeba',size=11){const p=iso(x,y,z);ctx.font='800 '+Math.max(9,size*scale/.7)+'px system-ui';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#25152d';ctx.strokeText(s,...p);ctx.fillStyle=color;ctx.fillText(s,...p)}
function box(x,y,w,d,h,top,left,right){const a=iso(x,y,h),b=iso(x+w,y,h),e=iso(x+w,y+d,h),f=iso(x,y+d,h);poly([f,e,iso(x+w,y+d),iso(x,y+d)],left,'#2d203e');poly([b,e,iso(x+w,y+d),iso(x+w,y)],right,'#2d203e');poly([a,b,e,f],top,'#40304b')}
function tree(x,y){const p=iso(x,y);ctx.fillStyle='#26352d55';ctx.beginPath();ctx.ellipse(p[0]+8*scale,p[1]+3*scale,19*scale,7*scale,0,0,Math.PI*2);ctx.fill();line(p,iso(x,y,45),'#a27b50',5*scale);const q=iso(x,y,45);for(let i=0;i<7;i++){const a=i*Math.PI*2/7+.15;ctx.strokeStyle=i%2?'#287e64':'#54a478';ctx.lineWidth=4*scale;ctx.beginPath();ctx.moveTo(...q);ctx.quadraticCurveTo(q[0]+Math.cos(a)*17*scale,q[1]-13*scale,q[0]+Math.cos(a)*27*scale,q[1]+Math.sin(a)*15*scale);ctx.stroke()}}
function marker(x,y,text,color='#ffca7e'){const p=iso(x,y),pulse=1+Math.sin(time*3)*.13;ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p[0],p[1],22*scale*pulse,11*scale*pulse,0,0,Math.PI*2);ctx.stroke();const q=iso(x,y,48+Math.sin(time*3)*5);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(q[0],q[1]-10);ctx.lineTo(q[0]+9,q[1]);ctx.lineTo(q[0],q[1]+10);ctx.lineTo(q[0]-9,q[1]);ctx.closePath();ctx.fill();ctx.fillStyle='#27162d';ctx.font='900 10px system-ui';ctx.textAlign='center';ctx.fillText(text,q[0],q[1]+3.5);ctx.restore()}
function person(){const p=iso(player.x,player.y);ctx.fillStyle='#1d183a88';ctx.beginPath();ctx.ellipse(p[0],p[1],13*scale,7*scale,0,0,Math.PI*2);ctx.fill();let color=save.char==='lucia'?'#ff84b9':'#76cce8',s=scale;const step=keys.size?Math.sin(time*13)*4*s:0;line([p[0]-3*s,p[1]-9*s],[p[0]-5*s+step,p[1]],'#23213d',4*s);line([p[0]+3*s,p[1]-9*s],[p[0]+5*s-step,p[1]],'#23213d',4*s);line([p[0],p[1]-10*s],[p[0],p[1]-25*s],color,12*s);ctx.fillStyle='#e7a780';ctx.beginPath();ctx.arc(p[0],p[1]-30*s,6.5*s,0,Math.PI*2);ctx.fill();ctx.fillStyle='#2c2035';ctx.fillRect(p[0]-6*s,p[1]-36*s,12*s,5*s)}
function vehicle(){const x=car.x-18,y=car.y-10;box(x,y,36,20,8,'#f882a9','#874779','#483658');box(x+8,y+3,18,14,16,'#9bafd0','#53496f','#332d4a');label(car.x,car.y,27,driving?'':'E','#ffe0ae',11)}
const trees=[];for(let i=0;i<4;i++){const b=blocks[i];trees.push([b.x-24,b.y-25],[b.x+b.w+24,b.y+b.d+25],[b.x+b.w+24,b.y-24])}

const palette={road:'#343b43',curb:'#d3c1a2',sand:'#edce9d',grass:'#759875',water:'#267f98'};
function front(x,y,w,z,h,color){poly([iso(x,y,z),iso(x+w,y,z),iso(x+w,y,z+h),iso(x,y,z+h)],color)}
function side(x,y,d,z,h,color){poly([iso(x,y,z),iso(x,y+d,z),iso(x,y+d,z+h),iso(x,y,z+h)],color)}
function oval(x,y,rx,ry,fill){const p=iso(x,y);ctx.beginPath();ctx.ellipse(p[0],p[1],rx*scale,ry*scale,0,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill()}
function sign(x,y,z,words,color='#fff7e4',size=13){label(x,y,z,words,color,size)}
function shadow(x,y,w,d){poly([iso(x+12,y+20),iso(x+w+32,y+20),iso(x+w+32,y+d+34),iso(x+12,y+d+34)],'#293a4050')}
function building(b){
 const {x,y,w,d,h,id}=b;shadow(x,y,w,d);
 if(id===0){
  // Art Deco student hotel: stepped crown, turquoise windows, cream stucco.
  box(x,y,w,d,h,'#fff0cf','#e5b995','#bc8b80');
  box(x+22,y+20,w-44,d-40,h+13,'#f3d5b0','#d49e81','#af7877');
  for(let z=28;z<h;z+=24){
   front(x+10,y+d,w-20,z-5,3,'#e38878');
   side(x+w,y+10,d-20,z-5,3,'#aa6868');
   for(let i=14;i<w-15;i+=29){front(x+i,y+d,17,z,14,'#438d9c');front(x+i+2,y+d,2,z+1,12,'#a9e6df')}
   for(let i=14;i<d-15;i+=29)side(x+w,y+i,17,z,14,'#557d8b');
  }
  front(x+80,y+d,50,0,23,'#4b7880');box(x+48,y+d-18,w-96,18,26,'#f08083','#bf575e','#a95562');
  sign(x+w/2,y+d/2,h+24,'VIVAVAULT','#fff1bc',16);
 }else if(id===1){
  // Industrial workshop, roller shutters, inspection stripes, rooftop solar.
  box(x,y,w,d,h,'#b9d4cb','#7d9d98','#596e72');
  box(x+10,y+10,w-20,d-20,h+7,'#8faaa8','#789392','#4d666a');
  for(let i=0;i<3;i++){const xx=x+12+i*67;front(xx,y+d,54,0,40,'#33454e');for(let z=4;z<38;z+=5)front(xx+2,y+d,50,z,1.5,'#738e92');front(xx,y+d,54,43,5,'#f3b94c')}
  for(let i=18;i<d-15;i+=45)side(x+w,y+i,24,30,20,'#b5e2df');
  for(let i=0;i<4;i++){box(x+19+i*43,y+22,36,55,h+9,'#355f79','#27485f','#244257');line(iso(x+22+i*43,y+49,h+9),iso(x+51+i*43,y+49,h+9),'#77b1bf',1)}
  sign(x+w/2,y+d/2,h+25,'AFTERCOMPILE','#ffcf6f',16);
 }else if(id===2){
  // Low ranger lodge, timber cladding and a gabled roof.
  box(x,y,w,d,h,'#d0a574','#ad8152','#87613c');
  for(let i=8;i<w-10;i+=14)front(x+i,y+d,2,0,h,'#8b6340');
  for(let i=18;i<w-20;i+=46)front(x+i,y+d,28,19,22,'#87b8b1');
  front(x+82,y+d,43,0,39,'#5a6549');
  const ridge=y+d/2,roof=h+30;
  poly([iso(x,y,h),iso(x+w,y,h),iso(x+w,ridge,roof),iso(x,ridge,roof)],'#486d56');
  poly([iso(x,ridge,roof),iso(x+w,ridge,roof),iso(x+w,y+d,h),iso(x,y+d,h)],'#68896c');
  poly([iso(x+w,y,h),iso(x+w,ridge,roof),iso(x+w,y+d,h)],'#805c3e');
  for(let i=15;i<w;i+=25)line(iso(x+i,ridge,roof),iso(x+i,y+d,h),'#3f614e',1);
  sign(x+w/2,ridge,roof+17,'TRAILSYNC','#f9dfaa',16);
 }else{
  // Neon recording studio and broadcast mast.
  box(x,y,w,d,h,'#e0b6a0','#d9a098','#8d747b');
  box(x+15,y+15,w-30,d-30,h+8,'#b97a85','#946372','#695363');
  for(let z=24;z<h;z+=26){front(x+12,y+d,w-24,z,13,'#354b66');side(x+w,y+12,d-24,z,13,'#3b5169');front(x+10,y+d,w-20,z+15,2.5,'#ff8bb6')}
  front(x+25,y+d,160,45,25,'#332f4b');sign(x+w/2,y+d,52,'DATAPOCALYPSE','#ffb1dd',13);
  box(x+70,y+65,70,65,h+12,'#d3adb0','#aa8390','#876676');
  const p=iso(x+w/2,y+d/2,h+12),q=iso(x+w/2,y+d/2,h+54);
  line(p,q,'#ece3d9',2);line([p[0]-15*scale,p[1]-12*scale],[p[0]+15*scale,p[1]-12*scale],'#f6aece',2);
  ctx.fillStyle=Math.sin(time*4)>.0?'#ff526e':'#9b405d';ctx.beginPath();ctx.arc(q[0],q[1],3,0,Math.PI*2);ctx.fill();
  sign(x+w/2,y+d/2,h+64,'ON AIR FM','#ffb4db',14);
 }
}
function lamp(x,y){
 const p=iso(x,y),q=iso(x,y,52);
 line(p,q,'#52666a',3*scale);line(q,[q[0]+10*scale,q[1]],'#52666a',3*scale);
 ctx.fillStyle='#ffdfa1';ctx.beginPath();ctx.ellipse(q[0]+11*scale,q[1]+2*scale,4*scale,2.5*scale,0,0,Math.PI*2);ctx.fill();
}
function umbrella(x,y,c){
 oval(x,y,17,8,'#8b765440');const p=iso(x,y,25);line(iso(x,y),p,'#f9ebd1',2);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4;poly([p,[p[0]+Math.cos(a)*17*scale,p[1]+Math.sin(a)*8*scale+5*scale],[p[0]+Math.cos(b)*17*scale,p[1]+Math.sin(b)*8*scale+5*scale]],i%2?c:'#fff5de')}
}
function auto(x,y,c,axis=0){
 const w=axis?19:36,d=axis?36:19;
 shadow(x-w/2,y-d/2,w,d);box(x-w/2,y-d/2,w,d,7,c,'#46585c','#344650');
 box(x-w*.29,y-d*.30,w*.58,d*.60,14,'#a6cbd5','#537883','#415b68');
}
function terrain(){
 // Extend scenery past the playable boundary: no floating square or blank void.
 const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#91c5c8');g.addColorStop(.45,'#abd7cc');g.addColorStop(1,'#f9d0a1');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ground(-1800,-1800,1890,4800,'#277f9b');
 ground(-180,-1800,270,4800,'#51b2b7');
 ground(-36,-1800,168,4800,'#edce9d');
 for(let i=0;i<10;i++){
  const xx=-15-i*20+Math.sin(time*.9+i*.7)*8;
  for(let k=-900;k<2100;k+=125){const y=k+(i%3)*25;line(iso(xx,y),iso(xx,y+40+Math.sin(time+i)*10),'#ccefe270',1.1)}
 }
 ground(91,-1800,2600,4800,'#8fa58b');
 ground(91,-1800,41,4800,'#e6c597');
 ground(101,-1800,17,4800,'#f5dfba');
 // Actual blocks have distinctive terrain and sidewalks.
 for(const b of blocks){
  const fill=['#dcc5a5','#a6b8b4','#87a66e','#cbb2a3'][b.id];
  ground(b.x-50,b.y-50,b.w+100,b.d+100,fill,'#bac5b0');
  ground(b.x-20,b.y-20,b.w+40,b.d+40,['#f0dec0','#c7c9b9','#bcab80','#e1c9b9'][b.id]);
 }
 // Park paths and a pool.
 ground(305,945,170,22,'#d5ba87');ground(242,755,21,140,'#c8b382');
 ground(337,240,108,42,'#f5e3c2');ground(342,245,98,32,'#5baebc','#e6f4da');
 for(let i=0;i<7;i++)line(iso(350+i*13,249+Math.sin(time+i)*2),iso(350+i*13,266),'#9cdbe0',1);
 for(const v of roads){
  ground(v-54,-1200,108,3600,'#d2c9b4');ground(v-45,-1200,90,3600,palette.road);
  ground(132,v-54,2200,108,'#d2c9b4');ground(132,v-45,2200,90,palette.road);
 }
 for(const v of roads){
  for(let k=-400;k<1650;k+=58){
   if(roads.some(q=>Math.abs(k-q)<72))continue;
   ground(v-1.6,k,3.2,25,'#eacb80');if(k>=132)ground(k,v-1.6,25,3.2,'#eacb80');
  }
  for(const q of roads)for(let i=0;i<6;i++){
   ground(v-36+i*12,q+52,6,12,'#eee5cc');
   ground(v+52,q-36+i*12,12,6,'#eee5cc');
  }
 }
 // Garage parking aprons, walkway markings and seaside boardwalk.
 ground(730,512,160,19,'#777e7b');for(let i=0;i<5;i++)ground(735+i*30,513,2,17,'#e8cc7f');
 for(let k=30;k<1200;k+=38)line(iso(102,k),iso(118,k),'#bfa778',.7);
 // animated boats offshore (non-playable scenery)
 for(let i=0;i<3;i++){
  let x=-105-i*46,y=((time*(11+i*3)+i*410)%1350)-75;
  oval(x,y+17,8,18,'#d2f1df55');box(x-9,y-20,18,40,4,'#fff3d2','#d4c3a9','#9baeb2');
  box(x-6,y-8,12,15,10,['#e98077','#f1cf77','#a8d6d8'][i],'#eee5d6','#9cb6ba');
 }
}
const scenery=[];
function prop(x,y,fn){scenery.push({depth:x+y,fn})}
for(let y=95;y<1200;y+=130){const yy=y;prop(113,yy,()=>tree(113,yy))}
for(let y=100;y<1200;y+=135){const yy=y;prop(43,yy,()=>umbrella(43,yy,['#ee8179','#5aaeb7','#eeb76b'][Math.floor(yy/135)%3]))}
for(const x of [240,660,1080])for(const y of [180,600,1020])prop(x,y+56,()=>lamp(x,y+56));
for(const x of [260,520,680,945])for(const y of [275,695])prop(x,y,()=>tree(x,y));
for(const [x,y,color,axis] of [[740,556,'#d08b52',0],[880,555,'#e4e0cb',0],[355,103,'#77b5c3',0],[930,690,'#e88489',1]])prop(x,y,()=>auto(x,y,color,axis));
// Background skyline and coastal parks outside the interactive area.
for(let i=0;i<9;i++){
 const x=1280+((i%2)*135),y=80+i*150,h=65+(i*71)%155;
 prop(x+80,y+90,()=>{shadow(x,y,90,90);box(x,y,90,90,h,['#a6c8c3','#dbc4a5','#c7b4ad'][i%3],'#9aada6','#7b9295');for(let z=17;z<h-8;z+=22){for(let k=10;k<80;k+=20)front(x+k,y+90,12,z,9,'#729aab');side(x+90,y+12,66,z,8,'#a6d2ce')}});
}
for(let i=0;i<8;i++){
 const x=250+i*130,y=-88;
 prop(x,y,()=>{ground(x-30,y-30,60,60,'#7c9d71');tree(x,y)});
}
for(let i=0;i<5;i++){
 const x=310+i*165,y=1280;
 prop(x,y,()=>{ground(x-38,y-30,76,60,'#b7b18c');tree(x,y);tree(x+22,y-15)});
}
function movingTraffic(){
 const out=[];
 for(let i=0;i<6;i++){
  const v=roads[i%3],axis=i<3?1:0,shift=((time*(32+i*4)+i*227)%1100)+55;
  const x=axis?v+23:Math.max(135,shift),y=axis?shift:v-23;
  const col=['#dc8b64','#96b9bb','#e1d0a5','#dc91a2','#d7dfcd','#eebc78'][i];
  out.push({depth:x+y,fn:()=>auto(x,y,col,axis)});
 }
 return out;
}

function render(){ctx.setTransform(dpr,0,0,dpr,0,0);terrain();const drawables=[...blocks.map(b=>({depth:b.x+b.y+b.w+b.d,fn:()=>{ctx.save();if(obscuresPlayer(b))ctx.globalAlpha=.35;building(b);ctx.restore()}})),...trees.map(([x,y])=>({depth:x+y,fn:()=>tree(x,y)})),...scenery,...movingTraffic(),...(!driving?[{depth:car.x+car.y,fn:vehicle}]:[])];drawables.sort((a,b)=>a.depth-b.depth).forEach(o=>o.fn());if(driving)vehicle();else person();drawPlayerIndicator();missions.forEach((q,i)=>marker(q.x,q.y,save.done.includes(i)?'✓':String(i+1),save.done.includes(i)?'#8aeab2':'#ffd086'));if(active&&active.items)active.items.forEach((p,i)=>{if(!active.collected.has(i)&&(active.id!==2||i===active.collected.size))marker(p[0],p[1],active.id===0?'$':'!', '#ff86cd')});drawMap();}
function drawMap(){const w=mc.width,h=mc.height,sx=w/WORLD,sy=h/WORLD;m.fillStyle='#8fa58b';m.fillRect(0,0,w,h);m.fillStyle='#277f9b';m.fillRect(0,0,85*sx,h);m.fillStyle='#edce9d';m.fillRect(85*sx,0,47*sx,h);m.fillStyle='#3b454b';for(const r of roads){m.fillRect((r-48)*sx,0,96*sx,h);m.fillRect(0,(r-48)*sy,w,96*sy)}for(const b of blocks){m.fillStyle=b.color;m.fillRect(b.x*sx,b.y*sy,b.w*sx,b.d*sy)}missions.forEach((q,i)=>{m.fillStyle=save.done.includes(i)?'#8aeab2':'#ffd086';m.fillRect(q.x*sx-3,q.y*sy-3,6,6)});if(active&&active.items){m.fillStyle='#ff86cd';active.items.forEach((p,i)=>{if(!active.collected.has(i)&&(active.id!==2||i===active.collected.size))m.fillRect(p[0]*sx-2,p[1]*sy-2,4,4)})}m.fillStyle='#fff';m.beginPath();m.arc(player.x*sx,player.y*sy,3.6,0,Math.PI*2);m.fill();m.fillStyle='#ffb8d9';m.font='800 9px system-ui';m.fillText('N',w-14,12)}
function dist(x,y){return Math.hypot(player.x-x,player.y-y)}
function nearby(){if(active&&active.items){for(let i=0;i<active.items.length;i++){const p=active.items[i];if(!active.collected.has(i)&&(active.id!==2||i===active.collected.size)&&dist(...p)<45)return{type:'item',i,text:active.id===0?'Collect resource':active.id===2?(i?'Deliver manifest':'Pick up manifest'):'Activate antenna'}}}if(!active){const i=missions.findIndex(q=>dist(q.x,q.y)<55);if(i>=0)return{type:'mission',i,text:save.done.includes(i)?'Review '+missions[i].name:'Start '+missions[i].name}}if(driving||dist(car.x,car.y)<45)return{type:'car',text:driving?'Exit vehicle':'Enter vehicle'};return null}
function update(dt){if(!started||!$('dialog').hidden||!$('phone').hidden)return;let dx=0,dy=0;if(keys.has('w')||keys.has('arrowup')){dx--;dy--}if(keys.has('s')||keys.has('arrowdown')){dx++;dy++}if(keys.has('a')||keys.has('arrowleft')){dx--;dy++}if(keys.has('d')||keys.has('arrowright')){dx++;dy--}const len=Math.hypot(dx,dy);if(len){const speed=driving?320:175;moveEntity(player,dx/len*speed*dt,dy/len*speed*dt,driving?CAR_RADIUS:WALK_RADIUS);if(driving){car.x=player.x;car.y=player.y}}camera.x+=(player.x-camera.x)*Math.min(1,dt*5);camera.y+=(player.y-camera.y)*Math.min(1,dt*5);const n=nearby();$('prompt').hidden=!n;if(n)$('promptText').textContent=n.text;$('district').textContent=player.x<155?'OCEAN DRIVE / BEACHFRONT':missions.reduce((a,b)=>dist(a.x,a.y)<dist(b.x,b.y)?a:b).district}
function frame(t){const dt=Math.min(.04,(t-last)/1000||0);last=t;time=t/1000;update(dt);render();requestAnimationFrame(frame)}requestAnimationFrame(frame);
function message(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600)}
function hud(){const n=save.done.length;$('rep').textContent=String(save.rp).padStart(3,'0')+' RP';$('stars').textContent='★'.repeat(n)+'☆'.repeat(5-n);$('count').textContent=n+' / 4';$('progress').style.width=n*25+'%';$('objective').textContent=active?missions[active.id].name:n===4?'CITY COMPLETE':'Choose your next mission';$('hint').textContent=active?missions[active.id].task:n===4?'Open your phone to read the unlocked dossier.':'Follow the numbered markers. Press E to interact.';$('mode').textContent=driving?'DRIVING':'ON FOOT'}
function dialog(tag,title,body,actions){keys.clear();$('dialogTag').textContent=tag;$('dialogTitle').textContent=title;$('dialogText').textContent=body;const a=$('dialogActions');a.replaceChildren();actions.forEach(([name,fn],i)=>{const b=document.createElement('button');b.textContent=name;if(i===0)b.className='primary';b.addEventListener('click',fn);a.append(b)});$('dialog').hidden=false}
function closeDialog(){$('dialog').hidden=true;keys.clear()}
function complete(id){if(!save.done.includes(id)){save.done.push(id);save.rp+=250;store()}active=null;closeDialog();hud();message(save.done.length===4?'CITY COMPLETE!\nDossier unlocked':'MISSION PASSED\n+250 RP')}
function start(i){const q=missions[i];dialog(q.tag,q.name,q.desc+'\n\n'+q.task,save.done.includes(i)?[['View project',()=>window.open(q.url,'_blank','noopener')],['Return to city',closeDialog]]:[['Accept mission',()=>{closeDialog();if(i===1){quiz(0);return}active={id:i,items:q.items,collected:new Set()};hud();message('MISSION STARTED')}],['View project',()=>window.open(q.url,'_blank','noopener')],['Not now',closeDialog]])}
const questions=[{q:'Which is the safer way to query user input?',a:['Parameterized query','String concatenation'],correct:0},{q:'Where should production API secrets be stored?',a:['Inside a public frontend bundle','Server-side environment variables'],correct:1},{q:'Who should verify permission to change a database record?',a:['Only the frontend button','The backend endpoint'],correct:1}];
function quiz(i){const q=questions[i];dialog('AFTERCOMPILE / CODE REVIEW '+(i+1)+'/3','Audit the code',q.q,[...q.a.map((a,j)=>[a,()=>{if(j!==q.correct){message('BUG DETECTED — TRY AGAIN');return}if(i+1===questions.length)complete(1);else quiz(i+1)}]),['Leave review',closeDialog]])}
function interact(){if(!started||!$('dialog').hidden||!$('phone').hidden)return;const n=nearby();if(!n){message('Move closer to a marker or vehicle');return}if(n.type==='mission')start(n.i);else if(n.type==='item'){active.collected.add(n.i);message(active.id===0?'RESOURCE '+active.collected.size+'/3':active.id===2?'MANIFEST PICKED UP':'SIGNAL ONLINE');if(active.collected.size===active.items.length)complete(active.id);else hud()}else{if(driving){const exit=findExit(car.x,car.y);if(!exit){message('Move the car away from the building first');return}driving=false;player.x=exit.x;player.y=exit.y}else{if(!canOccupy(car.x,car.y,CAR_RADIUS)){message('Vehicle is too close to an obstacle');return}driving=true;player.x=car.x;player.y=car.y}hud()}}
const phoneScreen=$('phoneScreen');function home(){phoneScreen.innerHTML='<h3>Welcome, player.</h3><div class="appgrid"><button class="app" data-app="missions"><b>◎</b>Missions</button><button class="app" data-app="dossier"><b>▤</b>Dossier</button><button class="app" data-app="skills"><b>⌘</b>Loadout</button><button class="app" data-app="contacts"><b>☎</b>Contacts</button><button class="app" data-app="radio"><b>♫</b>Radio</button><button class="app" data-app="settings"><b>⚙</b>Settings</button></div>';phoneScreen.querySelectorAll('[data-app]').forEach(b=>b.onclick=()=>app(b.dataset.app))}
function app(name){const back='<button class="back">‹ Home</button>';const entries=missions.map((q,i)=>'<div class="item"><b>'+(save.done.includes(i)?'✓ ':'○ ')+q.name+'</b>'+q.desc+'<br><a style="color:#ffc2d9" href="'+q.url+'" target="_blank" rel="noopener">Open project ↗</a></div>').join('');const pages={missions:'<h3>Mission log</h3>'+entries,dossier:'<h3>Developer dossier</h3>'+(save.done.length===4?'<p>Parth Sharma • IIT Madras BS Data Science student. Building full-stack applications, exploring data and AI, and teaching through Datapocalypse.</p><p>All four missions complete. The city is yours.</p>':'<p>Complete all four missions to unlock the full dossier. '+save.done.length+'/4 complete.</p>'),skills:'<h3>Equipment</h3><div class="item"><b>Languages</b>Python • JavaScript • TypeScript • SQL</div><div class="item"><b>Web development</b>Flask • Vue • Next.js</div><div class="item"><b>Data & infrastructure</b>PostgreSQL • SQLite • Redis • Git</div>',contacts:'<h3>Contacts</h3><div class="appgrid"><a class="app" href="https://github.com/DataSage-Parth" target="_blank" rel="noopener"><b>⌘</b>GitHub</a><a class="app" href="https://www.linkedin.com/in/parth-sharma-ds1605/" target="_blank" rel="noopener"><b>in</b>LinkedIn</a><a class="app" href="mailto:parthsharma6182@gmail.com"><b>@</b>Email</a><a class="app" href="https://vivavault.vercel.app/" target="_blank" rel="noopener"><b>V</b>VivaVault</a></div>',radio:'<h3>Datapocalypse FM</h3><p>Developer education, viva preparation and practical project breakdowns.</p><a class="app" href="https://www.youtube.com/@Datapocalypse-01" target="_blank" rel="noopener"><b>▶</b>Open channel</a>',settings:'<h3>Settings</h3><p>Progress lives only in this browser.</p><button class="app" id="reset">Reset game progress</button>'};phoneScreen.innerHTML=back+pages[name];phoneScreen.querySelector('.back').onclick=home;if(name==='settings')$('reset').onclick=()=>{if(confirm('Reset all local game progress?')){save.done=[];save.rp=0;active=null;store();hud();home()}}}
function phone(force){if(!started||!$('dialog').hidden)return;keys.clear();$('phone').hidden=force===undefined?!$('phone').hidden:!force;if(!$('phone').hidden)home()}
$('phoneToggle').onclick=()=>phone();$('closePhone').onclick=()=>phone(false);$('touchE').onclick=interact;$('touchP').onclick=()=>phone();
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(!started)return;if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','p'].includes(k)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){if(e.target.tagName==='BUTTON'||e.target.tagName==='A'){if(k.startsWith('arrow'))return}e.preventDefault();if(k==='e'&&!e.repeat)interact();else if(k==='p'&&!e.repeat)phone();else if(!['e','p'].includes(k))keys.add(k)}if(k==='escape'){if(!$('dialog').hidden)closeDialog();else phone(false)}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(k)});
function beginGame(){if($('welcome').hidden)return;$('welcome').hidden=true;keys.clear();started=true;hud();$('begin').blur();message('WELCOME TO DATASAGE CITY')}
$('begin').onclick=beginGame;
window.addEventListener('keydown',e=>{if(!$('welcome').hidden&&(e.key==='Enter'||e.key==='Escape')){e.preventDefault();if(!e.repeat)beginGame()}});
document.querySelectorAll('[data-character]').forEach(b=>b.onclick=()=>{save.char=b.dataset.character;store();started=false;keys.clear();$('intro').hidden=true;$('phone').hidden=true;$('welcome').hidden=false;$('begin').focus();hud()});hud();