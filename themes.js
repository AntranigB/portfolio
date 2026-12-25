/* Optional appearance preferences and decorative tropical effects. */
(() => {
  const root=document.documentElement;
  const darkPreference=window.matchMedia('(prefers-color-scheme: dark)');
  const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
  const read=key=>{try{return localStorage.getItem(key);}catch{return null;}};
  const write=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
  let chosenTheme=read('portfolio-theme');
  let tropical=read('portfolio-tropical')==='true',reef=null;
  function applyTheme(){
    const dark=chosenTheme?chosenTheme==='dark':darkPreference.matches;
    root.dataset.theme=dark?'dark':'light';
    document.querySelectorAll('.theme-toggle').forEach(button=>{
      button.textContent=dark?'☀':'☾';button.setAttribute('aria-pressed',String(dark));
      button.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');button.title=button.getAttribute('aria-label');
    });
    reef?.redraw();
  }
  function refreshPhoto(){
    document.querySelectorAll('.headshot[data-normal-src]').forEach(image=>{
      image.src=tropical&&image.dataset.tropicalSrc?image.dataset.tropicalSrc:image.dataset.normalSrc;
      image.closest('.headshot-frame')?.classList.toggle('tropical-photo',tropical);
    });
  }
  /* The reef is one canvas behind the page: water, light, fish, rising bubbles, and a sea floor at the very bottom.
     Scrolling dives deeper. Clicking an empty spot pops nearby bubbles or releases new ones. */
  function createReef(){
    const canvas=document.createElement('canvas');canvas.className='reef';canvas.setAttribute('aria-hidden','true');
    document.body.prepend(canvas);
    const ctx=canvas.getContext('2d'),still=motionPreference.matches,TAU=Math.PI*2;
    const rand=(low,high)=>low+Math.random()*(high-low);
    let width=0,height=0,frame=0,last=0,time=0,scroll=window.scrollY,pointer=null;
    let bubbles=[],pops=[],fish=[],plants=[],words=[],measured=-1e4;
    const palettes={
      light:{top:[222,250,246],deep:[139,211,218],ray:'255,255,255',rayAlpha:.5,rim:'20,122,140',fill:'255,255,255',sand:['#f7dfae','#e9c786'],kelp:['#2f9c7c','#58b98a'],coral:['#ff8f76','#f9b25f','#e885ad'],fishAlpha:.8},
      dark:{top:[14,72,86],deep:[4,20,40],ray:'140,240,230',rayAlpha:.1,rim:'160,240,235',fill:'150,235,235',sand:['#2b4a50','#1b333d'],kelp:['#14665c','#1f8570'],coral:['#c4604f','#b9803c','#a4527c'],fishAlpha:.72}
    };
    const kinds=[{body:'#ff8a4c',stripe:'#fff4e2',fin:'#e8632c'},{body:'#ffd04d',stripe:'#2f6f9f',fin:'#f2ac1d'},{body:'#37a7d8',stripe:'#ffe071',fin:'#1f7fb4'},{body:'#f27a9b',stripe:'#ffe3ea',fin:'#d9557c'}];
    const makeBubble=(x,y,r)=>({x:x??rand(0,width),y:y??height+rand(10,120),r:r??(Math.random()<.14?rand(16,30):rand(3,12)),phase:rand(0,TAU),sway:rand(.6,1.5),push:0});
    function makeFish(index){
      const school=index>=5;
      return {kind:kinds[school?2:index%kinds.length],size:school?rand(13,17):rand(26,46),dir:school?1:(index%2?1:-1),x:school?rand(-.25,-.05)*width:rand(0,width),y:school?.3+rand(-.05,.05):.12+index*.17,speed:school?34:rand(16,30),phase:rand(0,TAU),depth:school?.12:rand(.05,.2)};
    }
    function resize(){
      const oldWidth=width;width=window.innerWidth;height=window.innerHeight;
      const ratio=Math.min(window.devicePixelRatio||1,2);
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
      if(oldWidth!==width){
        const count=Math.round(Math.min(54,Math.max(20,width/24)));
        bubbles=Array.from({length:count},()=>makeBubble(undefined,rand(0,height)));
        fish=Array.from({length:width<700?4:10},(_,index)=>makeFish(index));
        plants=Array.from({length:Math.round(width/46)},(_,index)=>({x:(index+.5)*46+rand(-14,14),tall:rand(45,135),kelp:Math.random()<.6,tint:index,phase:rand(0,TAU)}));
      }
      measured=-1e4;draw();
    }
    /* Remember where the writing is, so anything drifting behind it fades and stays easy to read past. */
    function measureWords(){
      measured=performance.now();
      words=[...document.querySelectorAll('main :is(h1,h2,h3,p,li,figcaption,td,th),header a,header .role,footer :is(h2,p,a)')].filter(element=>!element.closest('.card')).map(element=>{
        const range=document.createRange();range.selectNodeContents(element);const box=range.getBoundingClientRect();
        return {left:box.left-8,right:box.right+8,top:box.top+window.scrollY-5,bottom:box.bottom+window.scrollY+5};
      }).filter(box=>box.right-box.left>20);
    }
    function clearness(item,x,y,reach){
      const top=y+window.scrollY,behind=words.some(box=>x+reach>box.left&&x-reach<box.right&&top+reach>box.top&&top-reach<box.bottom);
      const goal=behind?.22:1;item.clear=still||item.clear===undefined?goal:item.clear+(goal-item.clear)*.12;return item.clear;
    }
    const mix=(from,to,amount)=>`rgb(${from.map((value,index)=>Math.round(value+(to[index]-value)*amount)).join(',')})`;
    function drawWater(colors,depth){
      const water=ctx.createLinearGradient(0,0,0,height);
      water.addColorStop(0,mix(colors.top,colors.deep,depth*.55));water.addColorStop(1,mix(colors.top,colors.deep,.4+depth*.6));
      ctx.fillStyle=water;ctx.fillRect(0,0,width,height);
      const strength=colors.rayAlpha*(1-depth*.75);
      for(let index=0;index<6;index++){
        const x=width*(index*.2-.02)+Math.sin(time*.16+index*1.7)*50,spread=50+index%3*45,lean=height*.34;
        const ray=ctx.createLinearGradient(0,0,0,height*.95),pulse=.55+.45*Math.sin(time*.35+index*2.1);
        ray.addColorStop(0,`rgba(${colors.ray},${strength*pulse})`);ray.addColorStop(1,`rgba(${colors.ray},0)`);
        ctx.fillStyle=ray;ctx.beginPath();ctx.moveTo(x,-10);ctx.lineTo(x+spread,-10);ctx.lineTo(x+spread*2.3-lean,height);ctx.lineTo(x-lean,height);ctx.fill();
      }
    }
    function drawFish(item,colors){
      const s=item.size,wag=Math.sin(time*5+item.phase),{body,stripe,fin}=item.kind;
      const y=item.y*height+Math.sin(time*.6+item.phase)*12;
      ctx.save();ctx.globalAlpha=colors.fishAlpha*clearness(item,item.x,y,s*.7);ctx.translate(item.x,y);ctx.scale(item.dir,1);ctx.rotate(Math.sin(time*.6+item.phase+1.5)*.07);
      ctx.fillStyle=fin;ctx.beginPath();ctx.moveTo(-s*.42,0);ctx.quadraticCurveTo(-s*.7,-s*.1,-s*.88,-s*.34+wag*s*.08);ctx.quadraticCurveTo(-s*.72,wag*s*.06,-s*.88,s*.34+wag*s*.08);ctx.quadraticCurveTo(-s*.7,s*.1,-s*.42,0);ctx.fill();
      ctx.beginPath();ctx.moveTo(-s*.25,-s*.22);ctx.quadraticCurveTo(-s*.05,-s*.56,s*.22,-s*.24);ctx.fill();
      ctx.beginPath();ctx.moveTo(-s*.12,s*.24);ctx.quadraticCurveTo(-s*.1,s*.46,s*.12,s*.26);ctx.fill();
      const shape=new Path2D();shape.moveTo(s*.55,0);shape.bezierCurveTo(s*.34,-s*.4,-s*.2,-s*.4,-s*.48,0);shape.bezierCurveTo(-s*.2,s*.4,s*.34,s*.4,s*.55,0);
      ctx.fillStyle=body;ctx.fill(shape);ctx.save();ctx.clip(shape);ctx.fillStyle=stripe;
      ctx.fillRect(s*.1,-s,s*.09,s*2);ctx.fillRect(-s*.2,-s,s*.08,s*2);ctx.fillStyle='#ffffff38';ctx.fillRect(-s,-s,s*2,s*.86);ctx.restore();
      ctx.fillStyle=fin;ctx.beginPath();ctx.ellipse(-s*.02,s*.07,s*.13,s*.07,.5+wag*.35,0,TAU);ctx.fill();
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(s*.34,-s*.06,s*.075,0,TAU);ctx.fill();ctx.fillStyle='#12303a';ctx.beginPath();ctx.arc(s*.355,-s*.06,s*.042,0,TAU);ctx.fill();
      ctx.restore();
    }
    function drawFloor(colors,left){
      const base=height+left;
      if(base-190>height)return;
      const crest=x=>base-52-Math.sin(x*.006+1)*13-Math.sin(x*.017)*5;
      ctx.lineCap='round';
      plants.forEach(plant=>{
        const y=crest(plant.x)+12,sway=Math.sin(time*.8+plant.phase)*plant.tall*.13;
        if(plant.kelp){
          ctx.strokeStyle=colors.kelp[plant.tint%2];ctx.lineWidth=7;
          for(const offset of [-8,0,9]){const tall=plant.tall*(offset?.68:1);ctx.beginPath();ctx.moveTo(plant.x+offset*.4,y);ctx.bezierCurveTo(plant.x+offset-sway*.6,y-tall*.35,plant.x+offset+sway,y-tall*.7,plant.x+offset*1.8+sway*1.5,y-tall);ctx.stroke();}
        }else{
          ctx.strokeStyle=colors.coral[plant.tint%3];ctx.lineWidth=9;const tall=plant.tall*.5;
          for(const [dx,up,from] of [[0,1,0],[-20,.75,.25],[19,.85,.35],[-9,1.1,.55],[11,1.12,.6]]){ctx.beginPath();ctx.moveTo(plant.x,y-tall*from);ctx.quadraticCurveTo(plant.x+dx,y-tall*(from+.1),plant.x+dx,y-tall*up);ctx.stroke();}
        }
      });
      const sand=ctx.createLinearGradient(0,base-75,0,base);sand.addColorStop(0,colors.sand[0]);sand.addColorStop(1,colors.sand[1]);
      ctx.fillStyle=sand;ctx.beginPath();ctx.moveTo(0,base+400);for(let x=0;x<=width+20;x+=20)ctx.lineTo(x,crest(x));ctx.lineTo(width+20,base+400);ctx.fill();
    }
    function drawBubble(bubble,colors){
      ctx.globalAlpha=clearness(bubble,bubble.x,bubble.y,bubble.r);
      const {x,y,r}=bubble,shine=ctx.createRadialGradient(x-r*.3,y-r*.35,r*.1,x,y,r);
      shine.addColorStop(0,`rgba(${colors.fill},.5)`);shine.addColorStop(.65,`rgba(${colors.fill},.1)`);shine.addColorStop(1,`rgba(${colors.fill},.34)`);
      const squash=r>14&&!still?Math.sin(time*2.4+bubble.phase)*.045:0;
      ctx.fillStyle=shine;ctx.strokeStyle=`rgba(${colors.rim},.5)`;ctx.lineWidth=r>14?1.6:1;
      ctx.beginPath();ctx.ellipse(x,y,r*(1+squash),r*(1-squash),0,0,TAU);ctx.fill();ctx.stroke();
      ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=Math.max(1,r*.13);ctx.beginPath();ctx.arc(x,y,r*.68,Math.PI*1.08,Math.PI*1.42);ctx.stroke();
    }
    function draw(){
      if(still||performance.now()-measured>1000)measureWords();
      const colors=palettes[root.dataset.theme==='dark'?'dark':'light'],length=document.documentElement.scrollHeight-height;
      const depth=length>40?Math.min(1,Math.max(0,window.scrollY/length)):.35;
      drawWater(colors,depth);fish.forEach(item=>drawFish(item,colors));drawFloor(colors,Math.max(0,length-window.scrollY));
      bubbles.forEach(bubble=>drawBubble(bubble,colors));ctx.globalAlpha=1;
      pops.forEach(pop=>{ctx.strokeStyle=`rgba(${colors.rim},${1-pop.age/.45})`;ctx.lineWidth=2;const reach=pop.r*(1+pop.age*2);for(let index=0;index<8;index++){const angle=index*TAU/8;ctx.beginPath();ctx.moveTo(pop.x+Math.cos(angle)*reach,pop.y+Math.sin(angle)*reach);ctx.lineTo(pop.x+Math.cos(angle)*(reach+5),pop.y+Math.sin(angle)*(reach+5));ctx.stroke();}});
    }
    function step(now){
      const delta=Math.min(.05,(now-last)/1000||0);last=now;time+=delta;
      const moved=window.scrollY-scroll;scroll=window.scrollY;
      bubbles=bubbles.filter(bubble=>{
        bubble.y-=(24+bubble.r*2.6)*delta+moved*(.1+bubble.r*.012);
        bubble.x+=(Math.sin(time*bubble.sway+bubble.phase)*11+bubble.push)*delta;bubble.push*=1-Math.min(1,delta*2.5);
        if(pointer){const dx=bubble.x-pointer.x,dy=bubble.y-pointer.y,gap=Math.hypot(dx,dy);if(gap<95)bubble.push+=Math.sign(dx||1)*(95-gap)*4*delta;}
        if(bubble.y<-40||bubble.y>height+170){if(bubble.extra)return false;Object.assign(bubble,makeBubble(undefined,bubble.y<0?height+rand(10,90):-30));}
        return true;
      });
      fish.forEach(item=>{item.x+=item.dir*item.speed*delta;item.y-=moved*item.depth/height;if(item.y<-.1)item.y=1.05;if(item.y>1.1)item.y=-.05;if(item.x>width+90)item.x=-90;if(item.x<-width*.3-90)item.x=width+90;});
      pops=pops.filter(pop=>(pop.age+=delta)<.45);
      draw();frame=requestAnimationFrame(step);
    }
    function burst(x,y,count,spread){for(let index=0;index<count&&bubbles.length<150;index++)bubbles.push({...makeBubble(x+rand(-spread,spread),y+rand(-14,14)+(spread>100?rand(0,150):0),rand(3,spread>100?22:10)),extra:true});}
    function click(event){
      if(event.target.closest('a,button,input,textarea,select,summary,dialog,video,canvas,model-viewer,[role=button],.card,.headshot-frame'))return;
      const hit=bubbles.filter(bubble=>Math.hypot(bubble.x-event.clientX,bubble.y-event.clientY)<bubble.r+12);
      if(!hit.length)return burst(event.clientX,event.clientY,7,16);
      hit.forEach(bubble=>{pops.push({x:bubble.x,y:bubble.y,r:bubble.r,age:0});if(bubble.extra)bubbles.splice(bubbles.indexOf(bubble),1);else Object.assign(bubble,makeBubble());});
    }
    const move=event=>{pointer=event.pointerType==='touch'?null:{x:event.clientX,y:event.clientY};},leave=()=>{pointer=null;};
    const run=()=>{cancelAnimationFrame(frame);if(!still&&!document.hidden){last=performance.now();scroll=window.scrollY;frame=requestAnimationFrame(step);}};
    window.addEventListener('resize',resize);document.addEventListener('visibilitychange',run);
    if(still)window.addEventListener('scroll',draw,{passive:true});
    else{document.addEventListener('click',click);document.addEventListener('pointermove',move,{passive:true});document.documentElement.addEventListener('pointerleave',leave);}
    const layout=new ResizeObserver(()=>{measured=-1e4;if(still)draw();});layout.observe(document.body);
    resize();run();
    return {
      redraw:draw,
      celebrate(){if(!still)burst(width/2,height+20,60,width/2);},
      destroy(){cancelAnimationFrame(frame);layout.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('scroll',draw);document.removeEventListener('visibilitychange',run);document.removeEventListener('click',click);document.removeEventListener('pointermove',move);document.documentElement.removeEventListener('pointerleave',leave);canvas.remove();}
    };
  }
  function applyTropical(){
    root.dataset.tropical=String(tropical);
    document.querySelectorAll('.tropical-toggle').forEach(button=>button.setAttribute('aria-pressed',String(tropical)));
    reef?.destroy();reef=tropical?createReef():null;
    refreshPhoto();
  }
  document.querySelectorAll('.theme-toggle').forEach(button=>button.addEventListener('click',()=>{
    chosenTheme=root.dataset.theme==='dark'?'light':'dark';write('portfolio-theme',chosenTheme);applyTheme();
  }));
  document.querySelectorAll('.tropical-toggle').forEach(button=>button.addEventListener('click',()=>{
    tropical=!tropical;write('portfolio-tropical',String(tropical));
    applyTropical();reef?.celebrate();
  }));
  darkPreference.addEventListener('change',()=>{if(!chosenTheme)applyTheme();});
  motionPreference.addEventListener('change',applyTropical);
  window.PortfolioAppearance={refreshPhoto};applyTheme();applyTropical();
})();
