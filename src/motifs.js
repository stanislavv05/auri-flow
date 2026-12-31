// Artwork is independent of task state. One choice for both the overview and Progress.
let motif=2;
const motifNames=()=>[tr('Орбита','Orbit'),tr('Кристалл','Crystal'),tr('Вершина','Summit')];
function motifControl(){
  return '<div class="motifs" role="group" aria-label="'+tr('Вид прогресса','Progress style')+'">'+
    motifNames().map((name,i)=>btn('motif:'+i,icon(['Orbit','Gem','Mountain'][i],17)+name,motif===i?'picked':'').replace('<button ','<button aria-pressed="'+(motif===i)+'" ')).join('')+'</div>';
}
const orbitPalette=['#f6c372','#75bfff','#ecb0ac','#c3aae9','#86dec2','#f1e0a4','#82d6ef','#ecba76'];
function stars(prefix){
  let seed=365;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  let lights='';
  for(let i=0;i<92;i++){
    const r=62+131*random(),a=random()*Math.PI*2;
    const x=(200+r*Math.sin(a)).toFixed(1),y=(200+r*Math.cos(a)).toFixed(1);
    lights+='<circle cx="'+x+'" cy="'+y+'" r="'+(.36+random()*.82).toFixed(1)+'" opacity="'+(.25+random()*.75).toFixed(2)+'"/>';
  }
  return '<g fill="#e1c581">'+lights+'</g>';
}
const orbits=[[123,68,-26],[149,92,-26],[179,117,-26],[190,150,-26]];
function moonPosition(s){
    const [rx,ry,angle]=orbits[[1,2,3,0,2,3,1,0][s]];
    const a=([224,317,79,6,170,267,122,50][s]+(skillPct(s)-50)*.135)*Math.PI/180;
    const t=angle*Math.PI/180;
    const x=(200+rx*Math.cos(a)*Math.cos(t)-ry*Math.sin(a)*Math.sin(t)).toFixed(1);
    const y=(200+rx*Math.cos(a)*Math.sin(t)+ry*Math.sin(a)*Math.cos(t)).toFixed(1);
    const r=(5+Math.min(skillLevel(s),14)*.72).toFixed(1);
    const color=orbitPalette[s],lit=skillPoints(s)>0;
    return {x,y,r,color,lit};
}
function orbitArt(prefix,fraction){
  const u=name=>'url(#'+prefix+name+')';
  let rings='',moons='',defs='',bands='';
  const paths=orbits;
  for(let i=0;i<paths.length;i++){
    const [rx,ry,angle]=paths[i];
    rings+='<ellipse cx="200" cy="200" rx="'+rx+'" ry="'+ry+'" transform="rotate('+angle+' 200 200)" fill="none" stroke="'+(i%2?'#e1ba76':'#a7c7f0')+'" stroke-opacity="'+(i%2?.65:.62)+'" stroke-width="'+(i===1?1.4:.9)+'"/>';
  }
  for(let s=0;s<8;s++){
    const {x,y,r,color,lit}=moonPosition(s);
    defs+='<radialGradient id="'+prefix+'m'+s+'" cx="30%" cy="24%" r="80%"><stop stop-color="#fffddd"/><stop offset=".39" stop-color="'+color+'"/><stop offset="1" stop-color="#182b53"/></radialGradient>';
    moons+='<g class="moon moon'+s+'" transform="translate('+x+' '+y+')">'+
      '<circle r="'+r*2.7+'" fill="'+u('light')+'" opacity="'+(lit?.65:0)+'"/>'+
      '<circle r="'+r+'" fill="'+u('m'+s)+'" stroke="'+color+'" stroke-opacity=".86" stroke-width=".75"/>'+
      '<circle class="moonHalo" fill="none" stroke="'+color+'" stroke-width="1.25" r="'+(+r+4)+'" opacity="'+(lit?.6:0)+'"/></g>';
  }
  for(let i=0;i<41;i++){
    let y=i*4.8-99;
    let v=6*Math.sin(i/2.39);
    bands+='<path d="M-112 '+y+' Q-70 '+(y+28+v)+' -26 '+(y+16+v)+' T55 '+(y+19+v)+' Q86 '+(y+17)+' 118 '+(y+4)+'" fill="none" stroke="'+(i%5===1?'#f8d294':'#c6e7ff')+'" stroke-opacity="'+(i%5===1?.51:.11+(i%4)*.06)+'" stroke-width="'+(i%5===1?1.7:.6)+'"/>';
  }
  return `<svg viewBox="0 0 400 400" aria-hidden="true"><defs>
    <radialGradient id="${prefix}glow"><stop stop-color="#5296e9" stop-opacity=".92"/><stop offset=".6" stop-color="#5a99ee" stop-opacity=".26"/><stop offset="1" stop-color="#589cfa" stop-opacity="0"/></radialGradient>
    <radialGradient id="${prefix}light"><stop stop-color="#fff7d4" stop-opacity=".92"/><stop offset="1" stop-color="#f8c677" stop-opacity="0"/></radialGradient>
    <radialGradient id="${prefix}ocean" cx="30%" cy="19%" r="83%"><stop stop-color="#f8e4ba"/><stop offset=".22" stop-color="#99b8cf"/><stop offset=".46" stop-color="#5086ba"/><stop offset=".73" stop-color="#1b466e"/><stop offset=".94" stop-color="#071832"/><stop offset="1" stop-color="#31527d"/></radialGradient>
    <radialGradient id="${prefix}dark" cx="88%" cy="84%" r="83%"><stop stop-color="#031026" stop-opacity=".9"/><stop offset=".58" stop-color="#001831" stop-opacity=".25"/><stop offset="1" stop-color="#061525" stop-opacity="0"/></radialGradient>
    <linearGradient id="${prefix}rim" x2=".8" y2="1"><stop stop-color="#fff8d5"/><stop offset=".38" stop-color="#ffe2a5"/><stop offset=".76" stop-color="#7e98bc"/><stop offset="1" stop-color="#87b7ee"/></linearGradient>
    <clipPath id="${prefix}disk"><circle r="82"/></clipPath>${defs}
   </defs>
   ${stars(prefix)}<circle cx="200" cy="200" r="166" fill="${u('glow')}"/>
   ${rings}
   <g transform="translate(200 200)">
    <circle r="83" fill="${u('ocean')}" stroke="${u('rim')}" stroke-width="2.1"/>
    <g clip-path="${u('disk')}"><g transform="rotate(-24)">${bands}</g></g><circle r="82" fill="${u('dark')}"/>
    <g transform="rotate(-26)" fill="none" stroke="${u('rim')}">
     <path d="M-123 0 A123 68 0 0 0 123 0" opacity=".56" stroke-width="1"/>
     <path d="M-133 0 A133 73 0 0 0 133 0" opacity=".84" stroke-width="2.4"/>
    </g>
    <circle cx="-52" cy="-64" r="36" fill="${u('light')}"/>
    <path d="M-53 -86L-51 -66L-32 -64L-51 -62L-53 -44L-55 -62L-72 -64L-55 -66Z" fill="#fff9cd"/>
   </g>
   ${moons}
   <g transform="rotate(-90 200 200)" fill="none" stroke-width="2">
    <circle cx="200" cy="200" r="195" stroke="#c5ad84" stroke-opacity=".15"/>
    <circle class="orbProgress" cx="200" cy="200" r="195" stroke="#ddb972" stroke-linecap="round" pathLength="100" stroke-dasharray="${fraction*100} 100"/>
   </g>
  </svg>`;
}
function crystalArt(prefix,fraction){
 const u=n=>'url(#'+prefix+n+')';
 const shape='200,27 294,93 318,219 262,315 200,369 122,321 79,209 113,94';
 const facets=[
  ['200,27 113,94 170,123',0],['200,27 170,123 232,89',1],['200,27 232,89 294,93',2],
  ['113,94 170,123 79,209',2],['170,123 232,89 214,225',0],['232,89 294,93 265,156',3],
  ['232,89 265,156 214,225',1],['294,93 318,219 265,156',0],['265,156 318,219 214,225',2],
  ['170,123 142,211 214,225',1],['79,209 142,211 170,123',3],
  ['79,209 122,321 142,211',1],['142,211 122,321 178,278',2],['142,211 178,278 214,225',0],
  ['214,225 178,278 200,369',1],['178,278 122,321 200,369',0],
  ['214,225 200,369 262,315',3],['214,225 262,315 283,247',2],
  ['318,219 283,247 262,315',3],['318,219 214,225 283,247',0]
 ];
 const palettes=[['#eefaff','#88c5ea','#1d4e85'],['#80cfff','#3272b2','#071a3a'],['#f5faff','#70aadb','#205794'],['#6fa5d8','#204c83','#071e42'],
 ['#ffffec','#ffe3a3','#b0772d'],['#ffedb5','#d7a348','#734325'],['#fffcdc','#f2ca78','#c18b37'],['#ffdc87','#a9712e','#5d3c34']];
 const defs=palettes.map(([a,b,c],i)=>`<linearGradient id="${prefix}f${i}" x1="${i%2?0:1}" y1="${i%3===0?1:0}" x2="${i%2?1:0}" y2="${i%3===0?0:1}"><stop stop-color="${a}"/><stop offset=".4" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('');
 const faces=n=>facets.map(([points,i])=>`<polygon points="${points}" fill="${u('f'+(i+n))}" stroke="#fffbea" stroke-opacity=".44" stroke-width=".8"/>`).join('');
 const y=369-342*fraction;
 return `<svg viewBox="0 0 400 400" aria-hidden="true"><defs>${defs}
 <radialGradient id="${prefix}shine"><stop stop-color="#ffe5aa"/><stop offset="1" stop-color="#ffce73" stop-opacity="0"/></radialGradient>
 <clipPath id="${prefix}clip"><rect class="crystalFill" x="0" y="${y}" width="400" height="375"/></clipPath>
 <clipPath id="${prefix}piece"><polygon points="${shape}"/></clipPath></defs>
 ${stars(prefix)}
 <g stroke="#cdae72" stroke-opacity=".35" fill="none" stroke-width="1"><circle cx="200" cy="200" r="170"/><circle cx="200" cy="200" r="157" stroke-dasharray="1 5"/><path d="M200 6L365 200L200 394L35 200Z"/></g>
 <ellipse cx="200" cy="376" rx="98" ry="14" fill="${u('shine')}" opacity=".5"/>
 <circle cx="200" cy="190" r="140" fill="${u('shine')}" opacity=".35"/>
 ${faces(0)}<g clip-path="${u('clip')}">${faces(4)}</g>
 <g clip-path="${u('piece')}"><g class="waterline" transform="translate(0 ${y})"><ellipse cx="200" cy="0" rx="180" ry="11" fill="${u('shine')}" opacity=".6"/><path d="M60 0H330" stroke="#fff5c3" stroke-width="1.7"/></g></g>
 <polygon points="${shape}" stroke="#fff7da" stroke-opacity=".8" fill="none" stroke-width="1.4"/>
 <g transform="translate(113 94)"><circle r="33" fill="${u('shine')}"/><path d="M-23 0L-2 -2L0 -29L2 -2L23 0L2 2L0 29L-2 2Z" fill="#fff"/></g>
 </svg>`;
}
function artMarkup(prefix){
  return [orbitArt,crystalArt,summitArt][motif](prefix,progress()/1000);
}
function motifDescription(){
  return tr([
    'Каждая планета - отдельный навык. Сегодняшние достижения подсвечены.',
    'Золотой слой поднимается с каждой заработанной единицей опыта.',
    'Золотая точка показывает, сколько пути до вершины уже пройдено.'
  ],[
    'Each planet represents a skill. Skills you worked on today glow.',
    'The gold rises as you earn XP toward the next level.',
    'The gold marker climbs toward the summit as you earn XP.'
  ])[motif];
}
function chooseMotif(i){
  if(i===motif || state.tab!==1)return;
  motif=i;
  pages.clear();
  if(navigable){
    document.body.dataset.motif=String(i);
    const art=main.querySelector('.model');
    cancelFlowArt(art);
    art.innerHTML=artMarkup('map');
    flowSwapArt(art);
    main.querySelector('.visualNote').textContent=motifDescription();
    main.querySelectorAll('.motifs button').forEach((el,k)=>{
      el.classList.toggle('picked',i===k);
      el.setAttribute('aria-pressed',String(i===k));
    });
    $('.avatar').innerHTML=icon(['Orbit','Gem','Mountain'][motif],20);
  }else render();
  save();
}
function updateMiniArt(art){
  const fraction=progress()/1000;
  if(motif===0){
    art.querySelector('.orbProgress').setAttribute('stroke-dasharray',fraction*100+' 100');
    art.querySelectorAll('.moon').forEach((el,i)=>{
      const {x,y,r,lit}=moonPosition(i);
      if(el.getAttribute('transform')==='translate('+x+' '+y+')' && el.children[1].getAttribute('r')===r && Boolean(+el.firstElementChild.getAttribute('opacity'))===lit)return;
      el.setAttribute('transform','translate('+x+' '+y+')');
      el.firstElementChild.setAttribute('r',r*2.7);
      el.firstElementChild.setAttribute('opacity',lit?.65:0);
      el.children[1].setAttribute('r',r);
      el.lastElementChild.setAttribute('r',+r+4);
      el.lastElementChild.setAttribute('opacity',lit?.6:0);
    });
  }else if(motif===1){
    const y=369-342*fraction;
    art.querySelector('.crystalFill').setAttribute('y',y);
    art.querySelector('.waterline').setAttribute('transform','translate(0 '+y+')');
  }else {
    const {at,total}=summitRoute;
    const [x,y]=at(fraction);
    art.querySelector('.ascent').setAttribute('stroke-dasharray',total*fraction+' '+(total+2));
    art.querySelectorAll('.beacon').forEach(el=>{el.setAttribute('cx',x);el.setAttribute('cy',y)});
    art.querySelectorAll('.camp').forEach((el,i)=>el.setAttribute('fill',i/4<=fraction?'#ffcd72':'#163451'));
  }
}
