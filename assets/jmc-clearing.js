window.jmcClearing = frame => {
 const canvas=document.querySelector('#clearing'), ctx=canvas.getContext('2d');
 const backdrop=document.createElement('canvas');
 backdrop.width=480;backdrop.height=184;
 let g=backdrop.getContext('2d'),seed=404;
 const rand=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
 function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h)}
 const sky=g.createLinearGradient(0,0,0,110);
 sky.addColorStop(0,'#303564');sky.addColorStop(.48,'#df7881');sky.addColorStop(.84,'#ffbe70');
 box(0,0,480,184,sky);
 for(let i=0;i<66;i++)box(rand(480),rand(42),1,1,'#fff5d5aa');
 for(let i=0;i<21;i++){
  const x=rand(480),y=22+rand(40);
  box(x,y,rand(55)+8,3,'#ffb09b77');box(x+9,y-3,rand(22)+8,3,'#ffb09b66');
 }
 box(232,52,28,28,'#fff6b0');
 for(let j=0;j<3;j++){
  for(let x=0;x<480;x+=3){
   const y=92+j*11-18*Math.abs(Math.sin(x*.025+j*4))-11*Math.sin(x*.047+j)+rand(4);
   const tint=['#92536e','#633e62','#353457'][j];
   box(x,y,3,70,tint);
   if(j===2)box(x,y-rand(9),2,12,tint);
  }
 }
 box(0,111,480,37,'#675579');
 for(let i=0;i<320;i++){
  const x=rand(480);box(x,111+rand(32),rand(13)+2,1,Math.abs(x-244)<rand(35)?'#ffd489':'#bb789066');
 }
 function pine(x,y,h,c){
  box(x-3,y-h,6,h,'#291f32');
  for(let i=0;i<4;i++){
   const w=Math.round(h*(.07+i*.035)),top=y-h+i*Math.round(h*.16);
   for(let k=0;k<4;k++){
    const r=Math.round(w*(k+1)/4);
    box(x-r,top+k*6,r*2,7,c);
    box(x-r,top+k*6,Math.max(2,r/2|0),3,'#73937444');
   }
  }
 }
 for(let i=0;i<40;i++){
  const x=rand(480);if(Math.abs(x-234)>84)pine(x,145,45+rand(45),'#243644');
 }
 pine(12,151,143,'#142933');pine(143,149,112,'#1b3838');pine(385,148,108,'#193337');pine(467,150,139,'#152935');
 box(0,150,480,34,'#452e34');
 for(let i=0;i<830;i++)box(rand(480),152+rand(32),2+rand(5),3,['#593833','#2e2632','#684237'][rand(3)]);
 box(0,148,480,7,'#436338');box(0,147,480,3,'#a8bc53');
 for(let x=0;x<480;x+=3){
  box(x,153,3,rand(6),'#436338');
  if(rand(3)===1)box(x,143-rand(4),2,7,'#738f39');
 }
 for(let x of [19,26,115,127,159,223,280,343,352,369,458]){
  box(x,139,1,8,'#6c993b');box(x-2,137,5,4,rand(2)?'#ff7153':'#ffe088');
 }
 // Timber cabin
 box(42,61,13,46,'#52404b');box(40,60,17,5,'#856262');
 box(32,98,78,50,'#492836');
 for(let y=101;y<147;y+=6)box(36,y,70,5,'#985135');
 for(let x of [32,102]){box(x,98,8,50,'#452934');box(x,98,2,50,'#703a2d')}
 for(let i=0;i<9;i++){
  box(22+i*5,100-i*5,98-i*10,7,'#302439');
  box(22+i*5,100-i*5,98-i*10,3,'#884438');
  box(22+i*5,100-i*5,6,3,'#d78645');
 }
 for(let x of [45,84,65]){
  const y=x===65?81:115;
  box(x-2,y-2,17,18,'#462733');
  for(let k=0;k<4;k++)box(x+k%2*7,y+(k>>1)*7,6,6,k<2?'#fff295':'#ffa63e');
 }
 box(61,110,20,38,'#352331');box(64,113,14,35,'#75412d');box(73,130,3,3,'#ffbd4d');
 box(56,145,30,4,'#bf7740');
 for(let i=0;i<3;i++){
  const x=408+i*20,y=i===1?108:128;
  box(x,y,20,148-y,'#494155');box(x,y,20,3,'#a69aa0');
  for(let k=0;k<24;k++)box(x+rand(17),y+4+rand(141-y),3,3,'#686072');
 }
 box(400,125,23,23,'#545462');box(400,125,23,3,'#988e8b');
 for(let i=0;i<9;i++){let x=401+rand(18),y=129+rand(15);box(x,y,4,3,'#0c989e');box(x,y,3,2,'#75ffea')}
 box(178,144,32,5,'#62372a');box(181,141,26,4,'#c57337');
 g=ctx;ctx.imageSmoothingEnabled=false;
 const pause=document.querySelector('#pause'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const stops={wave:91,warm:169,sword:282,mine:381,jump:237};
 const route=['mine','jump','sword','warm','wave'];
 let x=97,time=0,task='mine',age=0,index=0,paused=motion.matches,last=0,impact=-1,particles=[];
 function choose(next){
  task=next;age=0;impact=-1;index=route.indexOf(next);
  if(paused){x=stops[task];age=.24}
 }
 document.querySelectorAll('[data-task]').forEach(b=>b.onclick=()=>choose(b.dataset.task));
 function setPause(v){paused=v;pause.textContent=v?'Play Scene':'Pause Scene'}
 setPause(paused);pause.onclick=()=>setPause(!paused);
 motion.onchange=()=>setPause(motion.matches);
 function draw(now){
  requestAnimationFrame(draw);
  if(now-last<(paused?250:32))return;
  const dt=paused?0:Math.min(.06,(now-last)/1000);last=now;time+=dt;
  const delta=stops[task]-x,walking=Math.abs(delta)>.1;
  if(walking)x+=Math.sign(delta)*Math.min(Math.abs(delta),dt*55);
  else age+=dt;
  let kind=walking?'walk':task,dir=walking?Math.sign(delta):1;
  const tool=kind==='mine'||kind==='sword';
  const duration=tool ? .7 : kind==='jump' ? .85 : 1.8;
  if(!walking&&age>=duration*(tool?3:1))kind='idle';
  const t=walking?time*1.55%1:kind==='idle'?time*.5%1:age/duration%1;
  const hit=tool&&kind!=='idle'&&t>=.36&&t<.54;
  if(hit&&impact!==Math.floor(age/duration)){
   impact=Math.floor(age/duration);
   for(let i=0;i<10;i++)particles.push({x:x+26,y:kind==='mine'?131:121,dx:rand(58)-29,dy:-rand(52)-12,life:.5,c:kind==='mine'?'#62ffe2':'#ffcf66'});
  }
  g.setTransform(2,0,0,2,0,0);g.drawImage(backdrop,0,0);
  for(let i=0;i<5;i++){
   const u=(time*.28+i/5)%1;g.globalAlpha=.46*(1-u);
   box(45+u*16,54-u*51,5+Math.floor(9*u),6,'#ebbbbf');
  }
  g.globalAlpha=1;
  const glow=g.createRadialGradient(194,138,0,194,138,39+3*Math.sin(time*9));
  glow.addColorStop(0,'#ffa533aa');glow.addColorStop(1,'#ff761200');box(150,96,88,88,glow);
  for(let i=0;i<6;i++){
   const h=8+Math.round(5*Math.sin(i*3+time*10))+Math.min(i,5-i)*4;
   box(183+i*4,144-h,4,h,'#ff6a1a');box(183+i*4,144-h/2,4,Math.ceil(h/2),'#ffec69');
   const u=(i/6+time*.65)%1;box(192+8*Math.sin(i+time),132-u*22,1,2,'#ffce59');
  }
  // Straw practice target
  g.save();g.translate(310,148);if(hit&&task==='sword')g.rotate(.14);
  box(-3,-42,6,42,'#754231');box(-16,-29,32,5,'#995632');
  box(-9,-33,18,19,'#dfa740');box(-7,-31,14,14,'#ac3928');box(-4,-28,8,8,'#f9d290');box(-2,-26,4,4,'#ac3928');
  box(-7,-48,14,14,'#d9882d');box(-5,-43,3,3,'#432639');box(2,-43,3,3,'#432639');box(-10,-49,20,3,'#8e5128');g.restore();
  const sprite=frame(kind,t,dir);
  if(sprite){
   const y=150-(kind==='jump'?Math.sin(t*Math.PI)*24:0);
   box(x-11,148,22,3,'#21192e77');
   g.drawImage(sprite,x-28,y-64,56,64);
   if(sprite.grip){
    const [a,b,angle]=sprite.grip;
    g.save();g.translate(x-28+a/2,y-64+b/2);g.rotate((angle-36)*Math.PI/180);
    box(-4,-2,20,4,'#251e2c');box(-3,-1,18,2,'#bc773c');
    if(kind==='mine'){
     box(12,-10,5,20,'#153241');box(13,-9,3,18,'#40e6d3');
     for(let sign of [-1,1]){box(10,sign*9-2,4,4,'#249f9e');box(7,sign*11-1,4,2,'#75fff3')}
    }else{
     box(4,-6,4,12,'#145469');box(5,-5,2,10,'#58fbe8');
     box(8,-3,18,6,'#123444');box(8,-2,18,4,'#29bfc2');box(8,-2,17,2,'#9ffff1');box(26,-1,2,2,'#70fff5');
    }
    g.restore();
   }
  }
  for(const p of particles){p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=156*dt;p.life-=dt;box(p.x,p.y,2,2,p.c)}
  particles=particles.filter(p=>p.life>0);
  if(!paused&&age>duration*(tool?3:1)+1)choose(route[(index+1)%route.length]);
 }
 requestAnimationFrame(draw);
};
