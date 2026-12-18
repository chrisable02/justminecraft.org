window.jmcClearing = async frame => {
 const textures={}; await Promise.all(Object.entries({"poppy":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAVklEQVR42mMYBXQAbw10/s9WkvpPlsb9qppgzTA2yZpLlJnBNMmuAGmAYbK9ALJZwU3tv1qU6n+KAtGrX2MoGoDsd+0CLTAN4oMwSYbAaBibXJfgNQAAH2VCe7wPV9gAAAAASUVORK5CYII=","dandelion":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAUUlEQVR42mMYBcMe/H/j/x+Eydb875rl/49zVcGGkKoZrnFvlhLIININoUAzAojXsPwHYbI0evVr/A9drQuiybYdZgAIk+cSkAFwb5ADiLEZALIzTU6CcaDcAAAAAElFTkSuQmCC","azure_bluet":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAFVBMVEUAAAD39/fW6Oj/7E9Vqy1Smi5KjyhF3ORcAAAAAXRSTlMAQObYZgAAADpJREFUeNpjIBswQWlmYQWoQAijAVhAQFEELMTokGQKkUoJCBAGMxhNHZwgDBUXqH6WACiDjYGBgQEAxz0EkqFQctkAAAAASUVORK5CYII=","cornflower":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAIVBMVEX///9yj/FigeiObMNbnFFXjE1Gaus/eTUqTMcuaSRDLpmnoOIrAAAAAXRSTlMAQObYZgAAADpJREFUeNpjIA4wMiZBGIliaglgBlPHsgaIEKcBVBFrAEz5BAgVwBAAlWFwAGkBIriSUgcog9MBWRcAqC4G9wWWR48AAAAASUVORK5CYII=","short_grass":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAFVBMVEUAAAC4t7igoKCRkZGDgYN2d3ZsbGyS5OzOAAAAAXRSTlMAQObYZgAAAGJJREFUeNoFwYcBA0AQAiDU+/0nTgEAAAAAQCmhABWigIq4CiiNqhCIV72ogNBZnFA8+b00EVQnXvXFo1Z9elOveto9u1rN3N7e3nW3ne3u7Xav727uc/lc8k3i21wnCBKVP2JdBj8QjODMAAAAAElFTkSuQmCC","tall_grass_bottom":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAElBMVEUAAACsqqyUkZSDgYNzdXNnaWdf2vQMAAAAAXRSTlMAQObYZgAAAF5JREFUeNoFwYFhBCEAArCAdf+Fr/IJjqr4Sw+oo0KUwkyIUX2GaKmKQ+CjWoQ7CDUqJqCdfHAd6OdyISwqnkUYbm/MsOyavnBHhtBFJP8h8pRFCHmlsSAiRCNBoIsfyOUfd+bX2kkAAAAASUVORK5CYII=","tall_grass_top":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAElBMVEUAAACsqqyUkZSDgYNzdXNnaWdf2vQMAAAAAXRSTlMAQObYZgAAAFRJREFUeNoFwQENw0AMBDBfvgCiIkg1Aq8haMdh/KnUtgDsTcMeemG+zEZK7UFKGVREo3JEIzlSfZN48kcyV4bKNWduPJ8+cyPTZ8HRPT/b0j3P8gJ8HwZV51ZWPgAAAABJRU5ErkJggg==","campLog":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAALVBMVEUAAADCnWK4lF+fhE2YeEmWdEGRcUJWY3h0WjZfSis6SF9MPSYsNUMfIykZGx6CWYDLAAAAAXRSTlMAQObYZgAAAHVJREFUeNqNjEkSAzEIA/EyGMuS///cmKkc4lt0gKarkLmH9+5xZi63mGvNGekTw7z3eI+0x9uR0d09TtaJ1VKq/aY8rdyiPe0SrbZbUFvg4BYPchsoEII4EmUElEiQAGkYufWqIdBAJFIQCOaLvn2DkP4o/QBafQe4ddsvcQAAAABJRU5ErkJggg==","sword":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAJFBMVEUAAAAOPzYIJSAz68uk/fArx6weincVY1VoTh5JNhUoHguJZycazUdMAAAAAXRSTlMAQObYZgAAAExJREFUGNN1jsENwDAMAgGndpLuv29/jZFa/+4QwkA/ks5jyPky8cHxwyQAxslZNAaYiux9Zlb4A0XjNcVu1r0hvYacGwB0Rq0OSC4ehwkBE0lygnsAAAAASUVORK5CYII=","pickaxe":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAHlBMVEUAAAAz68srx6wnspqJZydoTh5JNhUOPzYoHgsIJSBDqdTeAAAAAXRSTlMAQObYZgAAAEVJREFUeNpjwArKywvANLuQsXoqmFU509gDKplkCaHZIowmgBkpDZMnQAQYgAywAMOkCRABhokTIAIMnFABqBYoowPNZgA7zw9D/CrJmgAAAABJRU5ErkJggg==","dirt":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAFVBMVEV5VTq5hVyHh4eWbEpsbGx0WERZPSk6VlZqAAAAa0lEQVR42gXBwQnDQAxFwSd+0FnLgs8+5SyjsA2kgZQgY9j+S8gMM61oM9R6W85NeBDs4BPLSpbk9bBeary02zGC02JIMIpVFCm5kkbtDUPIYt5HnaQuffNxPCuAgfiVH1bk7T5EkTPPovwPGbIOYwnMHcMAAAAASUVORK5CYII=","grass":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAeFBMVEV5VTqWbEq5hVyHh4dwsEZoqD5iojhsrEJhoTdpqT9npz1goDZXly1QkCZzs0l2tkyKuVp+vlRqqkCDslOBsFFmpjyQv2CSwWKTwmN/v1WXxmdvr0VkpDqcy2xrq0GNvF11tUttrUN0tEpfnzVxsUd0WERsbGxZPSmGrpghAAAAjElEQVR42gXBB0LCAAAEwd2LGkAFG3ZqIPf/HzLDebPebv+m8XXztlounk8cx5eP994/TN+f68W42nPo7n/Zu55/vn779Fg6t5e2U0+lBTEV2s5YoIptoUAIMEBCgggkClZBEUSKAgUstAAkCJIQm1QHEDQ4K5VCRQMAJCBcUZoSRRpKEwRFogwoKL0BxA0LD3lN79UAAAAASUVORK5CYII=","oak":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAFVBMVEW4lF+vj1WfhE1nUCx+YjeWdEHCnWJT722OAAAAaUlEQVR42gXBgRHAMAyEMKCX339jVwLZtrFt4wH6ElAoBMQqhec75A45Dw/WtrUNDQSzlwJIifoArb6sT6++SmBDt23bCASwMusxtEq1yA/lDvQ4YLFB2xobCmWBqFhiD6zq+9KKL0P9AbiHDNWkCjANAAAAAElFTkSuQmCC","log":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAElBMVEV0WjaYeEmRcUJfSitMPSY4Kxi/mP6UAAAAaElEQVR42gXBwQ3DIBREwSd2/90SKWAl8B0lDRAqcPpvJjM4lWpHuFevtkV9qttb3LJUezBV6nLInu7TYe2xEof15M1Q8I+3xgh8WZp5oKnkPLiprro2L8bdi8W142Egh9s+kLOnOfoDKZ4L2kN8RTwAAAAASUVORK5CYII=","roof":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAFVBMVEWCYTp6WjRwUi5VOh9aRCRhSy6IZTkEtiYIAAAAaUlEQVR42gXBgRHAMAyEMKCX339jVwLZtrFt4wH6ElAoBMQqhec75A45Dw/WtrUNDQSzlwJIifoArb6sT6++SmBDt23bCASwMusxtEq1yA/lDvQ4YLFB2xobCmWBqFhiD6zq+9KKL0P9AbiHDNWkCjANAAAAAElFTkSuQmCC","doorTop":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAIVBMVEUAAAC4lF+1jVCAi5Wmgk2WdEFrb3pvb29+YjdnUCxRPSSkG0tuAAAAAXRSTlMAQObYZgAAAF5JREFUeNpljjEOwDAIA01it5j/P7hqUIc0DDec0AGCjIj4IFDbGKGy7WYLAwCbKswWo6nEvW8YVHIMsnlG6x9NcIueZ43YoqtBUplN5fk6ZUmipTkvGXOJfMVVqXoAPykElwRqd4UAAAAASUVORK5CYII=","doorBottom":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAG1BMVEW4lF+1jVCAi5Wmgk2WdEFrb3p+YjdnUCxRPSS9AuqvAAAAX0lEQVR42mXPQQ7DUAgDUVMmNvc/caUgtfkKi1l484QuAnYFZgqrcVdVb4mabrDZRGKSZNuMRAB6i3fAtSXSX/EOh+K5lcbmrv1TvEr0OZXoOpVRH8rrF0eyeTBR5rwvVaIElBCZPbQAAAAASUVORK5CYII=","glass":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAWklEQVQ4y2O48Orlf3Lxigs3/zOAGA0NDQzkYKwGkGJg9brtqAaQ6hoUA0DOIdULGC4gFXcfPEuZAQPvguFiADnxD7OULBcgqyfbBSiZCUSAMMg0GE0MhukDAIj/+eJKhLbdAAAAAElFTkSuQmCC","stone":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAAAAAA6mKC9AAAAXklEQVR42gXBMQEAMAwEocqNgNuR8JYLb9uUruCRgLv0dFddBR6bsaF6Ucm2xTNAXddebGur4NVdV1R424xtoMewjW3zTuouUT2wgc2eyhR3XW9TVFR7CsC2PaBsxAdyLn2NNWHIVAAAAABJRU5ErkJggg==","ore":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAHlBMVEV/f3+Pj4+NrbEjlpge0NaioqLV//Z359FnZ2d0dHTXUAaKAAAAeElEQVR42gXBgQHAIAzDMLvAmvz/8CQEaWlaVKBEFZoUaHIlabMHUBmzZ2RsKdDEoVgAab4N/baptH577xnuAcDEeTOJg++RvSPNtwUszBC695zxPQjlNs6YtAUA1WaPAjXB7rf3HovOnpR37owA7ajg0BYAoAKA/g9mA6MdO18tAAAAAElFTkSuQmCC","target":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQBAMAAADt3eJSAAAAHlBMVEX+/v338uvz69/v4tDr17rcSkrVNTXILy+5MjKkNDT9cvPnAAAAf0lEQVR42gXBTQrCMBAG0O8oEyFdzww4uEwsYo/THwwuM4vUrQiWHLfvIUsSCUKw8iq9tBVPypo1O4xZWJLjJv/PfvAGC86XK/8wkHOIYcFAs9WBKiLN0SNVRJ6JIi14iAtZdlhure28YmJJorphSqo6jiusl6O8+xd3SZKI+QReeCVlbP4WLwAAAABJRU5ErkJggg==","pumpkin":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAMAAAAoLQ9TAAAAGFBMVEWgWgvjpkvjkB3EdhSkYxJ+PQ5EEwAtAAPAOjOxAAAAb0lEQVR42lXLAQoCQQxD0d9kJ7n/jcWOgpaGlgfBNu88th8MkrBkbsAztB5c4QE0T9OhrZntNIloUvQPQfqCF3JhEplJklnQyGPNaD4VatUuXWjb3P1AfkZgNZM4Gy9IEVKOBAcfG/D9OXvZe+C8AKwFA0AleoEzAAAAAElFTkSuQmCC","fire":"iVBORw0KGgoAAAANSUhEUgAAABAAAACACAMAAAA1SxkQAAAAGFBMVEUAAAD+/vv566vvzVbpvTnfohvJbAOxPwBr6S3vAAAAAXRSTlMAQObYZgAAAflJREFUeNp9lVuO5DgMBG1GPu5/493pGpckD9D8y4QkmgGSvn4ica49ak7HwGG0xodO7HQZsa3tSMxY27OOZkB9DkjRAM8r1gjQY1QMjJw8ORAzuE/SiplB/TowwzpSM3PfoORv1uH+PwZlffzVF4/mNBL3xaPXicyts2lhe3OiwbOYNQyGdOUAia/WSOB0VQsD2aADzHRBZwZGu571SARzM5Au/eJRXe8oLyMvZqUnszhNdy3H7dKMTLqgC7QXJwB7MY8Z0F6/gNGja7EbiYDtioAZ9KQNH0B6ToiZHxxo//jr3+gp+jJyHeXX47ibFt6rFbAnbYBhA5QIgbMlkUDK0iDNMTAIeq1ykb48ImYGeG5IzAfQdfBg1Ov36Esl2XUS52wHp69O7nXwGI75EaCcjmR9nR9N08VjOBEywAZsYPC6YYYZOYvofNrhm/MzL9BfYaSHkfrk4dhZMuatee9X1Kv7vEjpVn0kSc2qtiPcPasg3fXM2+CgbgbkHel9j9Sv5v4T8u8NkryUN6ONk14nj7aHkV7b6jckTTegOO2eRPYBPYPPR0dK9xugdafKuXFizdwbj09/3NsMos867W/lO4eR2O8/cg6d4F7ZHTtXl3ZPhInB7f7K4OW0V0fyQkgktBVnCRahRuJZjdt84GV85mVfSbN+L/8BcdMRnIl34rQAAAAASUVORK5CYII=","camp":"iVBORw0KGgoAAAANSUhEUgAAABAAAABACAMAAAAkowekAAAAPFBMVEWRcUL566vvzVbfohuYeEnJbANWY3iXTS10WjZfSis6SF9MPSYsNUMsND4mLDU4JBQiJy4fIykZGx4TFBa8NaszAAABhUlEQVR42rXTwZKkIBAEUMyctJwSgcL//9e1uu0IZ0+7hzkoZUAS+KIopWzl66ts1zuH6/N737+/s3iVW7kmtjnLFs22XFD2fdtCDDQd2ve9lDL6aK2RGmBGNcM0hiJGaG6lkOOwNmz0Q62XskdEiK0NnZqnSo0Z3VeRtJh1Fq9hIiisbuFRqlvOY6GoXmvxtQvEAkGre70ibvKVgiirGYnuEihz6/Ha1KuHR12zzBUeWVav1a+n/I+HHh5EsPHg7WHpAXAAGeUMcQymB9MDGIfa0LCDzW4P4vLgyXkyPXr+LwWzt0c3gkgP2evo8lVYQBHq6WECiUVMs5qR9IAIyfrHA6L42x5CqOHA7aH0oDSMGcUMYQykB9KDGAfTQ9eg2wO6PHBinvj0B0To9ohuAqHV1d9H95VaFoKymh5VJJBCq/cf/YFPf0w3g6jf9qDCHh5MDxOH7O4P6ukhGwfa4A8P2u3xuC+CrP/tYfHwACj1t4cJXJbHfblNRenjkbvIvMe/ePwBYdojR0QuCasAAAAASUVORK5CYII="}).map(async ([key,data])=>{const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();textures[key]=im;}));
 const canvas=document.querySelector('#clearing'), ctx=canvas.getContext('2d');
 const backdrop=document.createElement('canvas');
 backdrop.width=480;backdrop.height=184;
 let g=backdrop.getContext('2d'),seed=404;
 const rand=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
 function box(x,y,w,h,color){g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h)}
 g.imageSmoothingEnabled=false;
 function tile(k,x,y,w,h){g.save();g.beginPath();g.rect(x,y,w,h);g.clip();for(let a=x;a<x+w;a+=16)for(let b=y;b<y+h;b+=16)g.drawImage(textures[k],0,0,16,16,a,b,16,16);g.restore();}
 function block(k,x,y,w=16,h=w){g.drawImage(textures[k],0,0,16,16,x,y,w,h);}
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
 tile('dirt',0,163,480,21);tile('grass',0,147,480,16);
 // Vanilla vegetation with biome-style tint applied to grayscale grass.
 for(const key of ['short_grass','tall_grass_bottom','tall_grass_top']){
  const c=document.createElement('canvas');c.width=c.height=16;const p=c.getContext('2d');p.drawImage(textures[key],0,0);
  const d=p.getImageData(0,0,16,16);for(let i=0;i<d.data.length;i+=4){d.data[i]*=.60;d.data[i+1]*=.86;d.data[i+2]*=.38;}p.putImageData(d,0,0);textures[key]=c;
 }
 for(const x of [2,29,116,145,157,211,255,268,332,355,382,465])block('short_grass',x,131);
 for(const x of [7,132,348,475]){block('tall_grass_bottom',x,131);block('tall_grass_top',x,115);}
 const flowers=['poppy','dandelion','azure_bluet','cornflower'];
 [19,115,159,223,280,343,369,458].forEach((x,i)=>block(flowers[i%4],x-6,131));
 // Timber cabin
 tile('stone',42,61,13,46);tile('stone',40,60,17,5);
 tile('oak',32,98,78,50);
 tile('log',32,98,13,50);tile('log',98,98,12,50);
 for(let i=0;i<9;i++)tile('roof',22+i*5,100-i*5,98-i*10,7);
 for(const x of [45,84,65]){const y=x===65?81:115;tile(x===65?'roof':'oak',x,y,14,14);block('glass',x,y,14);}
 box(61,112,18,36,'#392b23');block('doorTop',61,112,18);block('doorBottom',61,130,18);
 tile('oak',56,145,30,4);
 for(const [x,y,k] of [[400,128,'ore'],[420,128,'stone'],[440,128,'stone'],[460,128,'stone'],[440,108,'stone']])block(k,x,y,20);
 g=ctx;ctx.imageSmoothingEnabled=false;
 // Cached ambient lighting; dynamic fire lighting is composited at scene resolution.
 const ambient=document.createElement('canvas');ambient.width=480;ambient.height=184;
 const light=ambient.getContext('2d');
 let wash=light.createLinearGradient(0,0,0,184);
 wash.addColorStop(0,'rgba(68,44,105,.10)');wash.addColorStop(.55,'rgba(255,170,95,.04)');wash.addColorStop(1,'rgba(27,20,49,.32)');
 light.fillStyle=wash;light.fillRect(0,0,480,184);
 let vignette=light.createRadialGradient(244,92,65,244,92,265);
 vignette.addColorStop(0,'rgba(12,10,28,0)');vignette.addColorStop(1,'rgba(12,10,28,.44)');
 light.fillStyle=vignette;light.fillRect(0,0,480,184);
 function shadow(x,y,w,h,alpha){g.save();g.translate(x,y);g.scale(w,h);const s=g.createRadialGradient(0,0,0,0,0,1);s.addColorStop(0,'rgba(15,12,24,'+alpha+')');s.addColorStop(1,'rgba(15,12,24,0)');g.fillStyle=s;g.fillRect(-1,-1,2,2);g.restore();}
 function lighting(time){
  g.save();g.drawImage(ambient,0,0);
  g.globalCompositeOperation='screen';
  const sun=g.createRadialGradient(246,65,8,246,65,112);
  sun.addColorStop(0,'rgba(255,190,112,.25)');sun.addColorStop(.4,'rgba(255,139,84,.10)');sun.addColorStop(1,'rgba(255,139,84,0)');
  box(134,0,224,177,sun);
  const flicker=.82+.10*Math.sin(time*9)+.06*Math.sin(time*17);
  const fire=g.createRadialGradient(194,132,2,194,132,72);
  fire.addColorStop(0,'rgba(255,174,66,'+(.48*flicker)+')');fire.addColorStop(.35,'rgba(255,121,36,'+(.23*flicker)+')');fire.addColorStop(1,'rgba(255,94,20,0)');
  box(122,60,144,124,fire);g.restore();
 }

 const pause=document.querySelector('#pause'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const stops={wave:91,warm:169,sword:282,mine:381,jump:237};
 const route=['mine','jump','sword','warm','wave'];
 let x=97,time=0,task='mine',age=0,index=0,paused=motion.matches,last=0,impact=-1,particles=[];
 function choose(next){
  task=next;age=0;impact=-1;index=route.indexOf(next);
  if(paused){x=stops[task];age=.24}
 }
 const reactionAtlas=new Image();reactionAtlas.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAAAYCAMAAAAF1QXXAAAAYFBMVEV4dnV6eHaCgH38/PyEgoGBfnu0tbVubGuurq6PFg3KMTenGhV1HBB3IxiyMja1PEPILSmWDRSJJBmEJySqDxGtGiWoISO/v8G/wb7Awr/Ew8bf///7XGf6YGn/dHsAAAA+AAcpAAAAIHRSTlMA////////////////////////////////////////AL+YQvsAAAGSSURBVHja7VXZcoMwDJSEDyBJm953//8zKx/YkiFlWto+dLIDxCsR70o2AHDGIhCbgGX8riA2VEVsRgkYYsh/GE2/oa8EEVXELhsokkQ0M2TMV+WFAzxlwJbZpSRR68BEaEO4rj8JtgHELJ85aQNZXXQo5m1jSC2y8rdmgH8ILR/FEDuwfFLO8xiJRMdCLpy6IVQdoBFZAI++qbg1wLCSh3qi5MT1ksWcaDr3hohEC8K9okGeEebga+bhBi/9sDyFcDXk45Fv8NEB4PIenm9yaGhW9D7TZKkYgOSmGMRWYS6on+tErQrofcjSVT+1ZKpXzq8DoATbKWeBFfipvMlQtRPfi3VFqoU/fTUDnr9P/xfjEeA4ns539Vov8FKHG3H5/jaO98ONVoxTu85F7ngUBn3XK+4S32rgdby7GoaDrDnN/8QGHpOPqOR44DJ3gm/ExXi72w3DXoSmylkoOnmIvIu8K/nKtzoI+gPMOxAq7EUHetEByTfjWtcv90Ba82defb0nFN+Ow/6z7PJT0P3UU/ABUfUJ/qn0OigAAAAASUVORK5CYII=';
 let reaction=null,hover=false,hitRect=null,facing=1,escape=0,fx=[],lastClick=-Infinity;
 const reactionTimes={pet:1.05,smack:.66,trip:1.38};
 function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*480/r.width,(e.clientY-r.top)*184/r.height];}
 function target(e){const [a,b]=point(e);return hitRect&&a>=hitRect[0]&&a<=hitRect[2]&&b>=hitRect[1]&&b<=hitRect[3];}
 function burst(action){const n=action==='pet'?5:action==='smack'?4:5;for(let i=0;i<n;i++)fx.push({action,x:x+(i-(n-1)/2)*3,y:action==='pet'?112:action==='smack'?130:146,dx:(i-(n-1)/2)*12,dy:action==='pet'?-24:-12,age:0,life:action==='pet'?1:.65});}
 function react(action){if(paused||performance.now()-lastClick<180||reaction?.action==='trip')return;lastClick=performance.now();reaction={action,age:0,dust:false};escape=0;if(action!=='trip')burst(action);}
 canvas.addEventListener('pointermove',e=>{hover=e.pointerType!=='touch'&&target(e);canvas.style.cursor=target(e)?'pointer':'default';});
 canvas.addEventListener('pointerleave',()=>{hover=false;canvas.style.cursor='default';});
 canvas.addEventListener('click',e=>{if(!target(e))return;const [,b]=point(e),fraction=(b-hitRect[1])/(hitRect[3]-hitRect[1]);react(e.shiftKey?'trip':e.altKey?'smack':fraction<.32?'pet':fraction>.78?'trip':'smack');});
 canvas.addEventListener('contextmenu',e=>{if(target(e)){e.preventDefault();react('smack');}});

 function setPause(v){paused=v;pause.textContent=v?'Play Scene':'Pause Scene'}
 setPause(paused);pause.onclick=()=>setPause(!paused);
 motion.onchange=()=>setPause(motion.matches);
 function draw(now){
  requestAnimationFrame(draw);
  if(now-last<(paused?250:32))return;
  const dt=paused?0:Math.min(.06,(now-last)/1000);last=now;time+=dt;
  const delta=stops[task]-x,walking=Math.abs(delta)>.1;
  if(!reaction&&!escape&&!hover){if(walking)x+=Math.sign(delta)*Math.min(Math.abs(delta),dt*55);else age+=dt;}
  let kind=walking?'walk':task,dir=walking?Math.sign(delta):1;
  if(!reaction&&!escape&&!hover)facing=dir;
  if(hover&&!reaction&&!escape){kind='idle';dir=facing;}
  const tool=kind==='mine'||kind==='sword';
  const duration=tool ? .7 : kind==='jump' ? .85 : 1.8;
  if(!walking&&age>=duration*(tool?3:1))kind='idle';
  let t=kind==='walk'?time*1.55%1:kind==='idle'?time*.5%1:age/duration%1;
  if(hover&&!reaction&&!escape){kind='idle';t=time*.5%1;}
  if(reaction){const a=reaction.action;reaction.age+=dt;kind=a;dir=facing;t=Math.min(1,reaction.age/reactionTimes[a]);if(a==='trip'&&!reaction.dust&&t>=.27){reaction.dust=true;burst('trip');}if(a==='smack'&&t<.45)x=Math.max(18,Math.min(462,x-facing*dt*50));if(t>=1){reaction=null;if(a==='smack'){escape=1.5;facing*=-1;}}}
  else if(escape>0){escape=Math.max(0,escape-dt);kind='run';dir=facing;t=time*2.25%1;x=Math.max(18,Math.min(462,x+dir*dt*85));}
  const hit=(kind==='mine'||kind==='sword')&&t>=.36&&t<.54;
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
  shadow(77,150,55,5,.55);shadow(194,150,24,4,.65);shadow(310,150,25,4,.55);shadow(440,150,42,5,.55);
  g.drawImage(textures.fire,0,Math.floor(time*12)%8*16,16,16,182,114,24,26);
  g.drawImage(textures.campLog,0,0,16,4,178,140,32,8);
  // Fence-post training dummy with target and carved pumpkin.
  g.save();g.translate(310,148);if(hit&&task==='sword')g.rotate(.14);
  tile('oak',-3,-42,6,42);tile('oak',-18,-29,36,5);
  block('target',-10,-35,20);block('pumpkin',-9,-53,18);g.restore();
  const sprite=frame(kind,t,dir);
  if(sprite){
   const y=150-(kind==='jump'?Math.sin(t*Math.PI)*24:0);
   shadow(x,149,15,3,kind==='jump'?.32:.68);
   g.drawImage(sprite,x-28,y-64,56,64);
   const bounds=sprite.hitBounds||[20,20,60,80];hitRect=[x-28+bounds[0]*.56,y-64+bounds[1]*.64,x-28+(bounds[0]+bounds[2])*.56,y-64+(bounds[1]+bounds[3])*.64];
   if(sprite.grip){
    const [a,b,angle]=sprite.grip;
    g.save();g.translate(x-28+a/2,y-64+b/2);g.rotate((angle-36)*Math.PI/180);
    g.rotate(Math.PI/4);g.drawImage(textures[kind==='mine'?'pickaxe':'sword'],-4,-20,24,24);
    g.restore();
   }
  }
  for(const p of particles){p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=156*dt;p.life-=dt;box(p.x,p.y,2,2,p.c)}
  particles=particles.filter(p=>p.life>0);
  lighting(time);
  for(const p of fx){p.age+=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;if(reactionAtlas.complete&&reactionAtlas.naturalWidth){const n=Math.min(7,Math.floor(p.age/.075));const sx=p.action==='pet'?0:p.action==='smack'?16+Math.min(5,n)*8:n*16;const sy=p.action==='trip'?0:16;const size=p.action==='trip'?16:8;g.save();g.globalAlpha=Math.max(0,1-p.age/p.life);g.drawImage(reactionAtlas,sx,sy,size,size,p.x-5,p.y-5,10,10);g.restore();}}fx=fx.filter(p=>p.age<p.life);
  if(!paused&&!reaction&&!escape&&!hover&&age>duration*(tool?3:1)+1)choose(route[(index+1)%route.length]);
 }
 requestAnimationFrame(draw);
};
