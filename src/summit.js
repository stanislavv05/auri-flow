const summitRoute=(()=>{
  const controls=[
    [135,335],[162,309],[224,291],[264,268],[194,246],
    [151,232],[178,209],[231,188],[204,162],[193,150],[209,128],[211,95]
  ];
  const route=[controls[0]];
  const lengths=[0];
  for(let n=0;n<controls.length-1;n++){
    const a=controls[n-1]||controls[n],b=controls[n],c=controls[n+1],d=controls[n+2]||c;
    for(let i=1;i<=16;i++){
      const t=i/16;
      const p=b.map((x,j)=>x+0.5*t*(c[j]-a[j]+t*(2*a[j]-5*x+4*c[j]-d[j]+t*(3*x-a[j]-3*c[j]+d[j]))));
      const last=route[route.length-1];
      lengths.push(lengths[lengths.length-1]+Math.hypot(p[0]-last[0],p[1]-last[1]));
      route.push(p);
    }
  }
  const total=lengths[lengths.length-1];
  function at(r){
    const l=total*r;
    const i=Math.max(1,lengths.findIndex(v=>v>=l));
    const a=route[i-1],b=route[i],s=(l-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return [a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1])];
  }
  const trail=route.map(p=>p.map(c=>c.toFixed(1)).join(',')).join(' ');
  return {at,total,trail};
})();
// The path and its illuminated tip share the same sampled curve and arc length.
function summitArt(prefix, fraction) {
  const key='summit-'+String(prefix).replace(/[^a-zA-Z0-9_-]/g,'-')+'-';
  const id=name=>key+name;
  const ink=name=>'url(#'+id(name)+')';
  const pos=Math.max(0,Math.min(1,Number(fraction)||0));
  const {at,total,trail}=summitRoute;
  const [x,y]=at(pos);
  const stars=[[89,107,1],[165,81,1.35],[294,120,1.2],[269,88,2.1],[154,60,1.6],[333,182,1.75],[264,143,.9],[183,99,1],[230,51,1.1],[306,137,1],[199,50,.75],[60,172,.95]];
  function forest(seed,left,right,y0,y1,height){
    let out='';
    for(let x=left;x<right;){
      const f=0.5+0.5*Math.sin(seed++*73.9);
      const h=height*(0.45+f*0.55),y=y0+(y1-y0)*(x-left)/(right-left)+f*5;
      out+='<path transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+') scale('+(h/40).toFixed(2)+')" d="M0 -40L-5 -23L-2 -25L-8 -11L-4 -14L-11 0H-1V5H1V0H11L4 -14L8 -11L2 -25L5 -23Z"/>';
      x+=h*.28;
    }
    return out;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" aria-hidden="true">
  <defs>
    <clipPath id="${id('disc')}"><circle cx="200" cy="200" r="172"/></clipPath>
    <linearGradient id="${id('sky')}" x2="0" y2="1">
      <stop stop-color="#06132c"/><stop offset=".29" stop-color="#214673"/><stop offset=".55" stop-color="#959cb4"/><stop offset=".73" stop-color="#edc58b"/>
    </linearGradient>
    <radialGradient id="${id('sunrise')}">
      <stop stop-color="#ffda91"/><stop offset=".34" stop-color="#ffa959" stop-opacity=".68"/><stop offset="1" stop-color="#ffab70" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${id('sun')}" x2="0" y2="1">
      <stop stop-color="#fffadf"/><stop offset="1" stop-color="#ffcb78"/>
    </linearGradient>
    <linearGradient id="${id('light')}" x1=".7" x2=".28" y2="1">
      <stop stop-color="#ffe8b4"/><stop offset=".25" stop-color="#a9bee0"/><stop offset=".62" stop-color="#4f77aa"/><stop offset="1" stop-color="#224470"/>
    </linearGradient>
    <linearGradient id="${id('rock')}" x2=".42" y2="1">
      <stop stop-color="#648abb"/><stop offset=".34" stop-color="#2f5589"/><stop offset="1" stop-color="#091a35"/>
    </linearGradient>
    <linearGradient id="${id('shade')}" x2=".2" y2="1">
      <stop stop-color="#214777"/><stop offset="1" stop-color="#0b1c39"/>
    </linearGradient>
    <linearGradient id="${id('base')}" x2=".18" y2="1">
      <stop stop-color="#294d77"/><stop offset="1" stop-color="#06152b"/>
    </linearGradient>
    <linearGradient id="${id('rim')}" x1="0" x2=".55" y2="1">
      <stop stop-color="#ffcf83"/><stop offset=".44" stop-color="#fff7df"/><stop offset="1" stop-color="#9ac2ea"/>
    </linearGradient>
    <radialGradient id="${id('beacon')}">
      <stop stop-color="#ffffde"/><stop offset=".24" stop-color="#ffca55" stop-opacity=".9"/><stop offset=".52" stop-color="#ff9e1b" stop-opacity=".42"/><stop offset="1" stop-color="#ff9e1b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g clip-path="${ink('disc')}">
    <circle cx="200" cy="200" r="172" fill="${ink('sky')}"/>
    <circle cx="121" cy="154" r="123" fill="${ink('sunrise')}"/>
    <circle cx="121" cy="154" r="44" fill="${ink('sun')}"/>
    <g stroke="#ffdda5" fill="none">
      <circle cx="121" cy="154" r="52" stroke-opacity=".48"/>
      <circle cx="121" cy="154" r="63" stroke-opacity=".18"/>
    </g>
    <g fill="#fff5d5">${stars.map(([sx,sy,r])=>r>1.5?`<path transform="translate(${sx} ${sy}) scale(${r*.6})" d="M0 -5L.9 -.9L4 0L.9 .9L0 5L-.9 .9L-4 0L-.9 -.9Z"/>`:`<circle cx="${sx}" cy="${sy}" r="${r}"/>`).join('')}</g>
    <g fill="#fff3cd" opacity=".58">
      <path d="M27 150L80 146L114 150Z M40 165L93 161L147 164Z M12 180L85 175L111 178Z"/>
      <path d="M270 156L316 153L333 156Z M299 162L350 159L376 162Z"/>
    </g>
    <path d="M0 204L60 176L69 182L87 158L119 189L131 184L171 212L284 175L299 153L329 185L343 181L400 218V373H0Z" fill="#758bb0"/>
    <path d="M24 208L60 176L50 191L61 187L55 198L87 158L80 181L88 176L99 194L119 189L87 207Z M248 209L299 153L290 179L302 169L312 182L329 185L312 189L304 182L290 204Z" fill="#f2dcbc"/>
    <path d="M0 214L55 190L68 198L102 175L143 216L296 208L315 189L328 200L356 169L400 215V384H0Z" fill="#465f89"/>
    <path d="M4 245L58 205L65 209L102 175L97 197L105 191L116 217L62 238Z M282 245L315 189L311 216L356 169L346 197L361 188L372 215Z" fill="#aac0da"/>
    <path d="M-5 304L66 234L111 213L140 170L155 165L177 133L187 130L211 93L244 140L257 145L289 194L303 199L334 241L400 293V400H0Z" fill="${ink('rock')}"/>
    <path d="M-5 304L66 234L111 213L140 170L155 165L177 133L187 130L211 93L203 128L211 143L190 170L157 181L143 211L113 226L81 268Z" fill="${ink('light')}"/>
    <path d="M211 93L244 140L257 145L289 194L303 199L334 241L386 277L338 273L282 234L266 225L219 155L203 128Z" fill="${ink('shade')}"/>
    <path d="M211 93L187 130L177 133L155 165L140 170L115 208L153 178L154 187L175 153L178 164L199 132L190 139L207 113L204 125Z" fill="${ink('rim')}"/>
    <path d="M211 93L244 140L257 145L278 178L246 151L245 162L227 138L230 155L213 125L209 138L203 128Z" fill="#a5bddf"/>
    <path d="M211 93L233 138L214 116L211 128L207 121Z M215 122L223 136L227 139L240 166L224 150L222 153Z" fill="#eff3ea"/>
    <path d="M212 140L196 172L181 180L166 209L152 214L172 181L162 183L143 211L156 181L189 168Z" fill="#789bc8"/>
    <path d="M184 151L172 172L194 156L178 177L151 191L165 173Z" fill="#d0dfeb"/>
    <path d="M213 144L221 176L253 204L243 198L273 239L227 208L198 184L161 223Z" fill="#274b7e"/>
    <path d="M211 149L189 178L203 169L180 199L214 174Z M211 184L219 199L239 215L224 208L232 225L202 204Z" fill="#5c84b8"/>
    <path d="M242 154L275 195L283 212L300 228L269 215L261 188Z M279 182L303 199L327 232L304 213Z" fill="#4a71a3"/>
    <path d="M248 152L286 197L268 184Z M294 197L306 205L321 226L303 209Z" fill="#a2c2e3"/>
    <path d="M33 282L86 236L106 229L138 193L117 227L130 219L116 238L141 228L171 199L160 221L190 217L157 250L81 287Z" fill="#7496bd"/>
    <path d="M23 277L96 227L125 209L108 230L113 231L66 259Z M118 244L150 217L137 239L154 236L113 258Z" fill="#b5cada"/>
    <path d="M0 254L83 288L144 238L171 248L199 223L238 247L261 246L278 226L308 245L329 235L400 260V400H0Z" fill="${ink('base')}"/>
    <path d="M80 292L143 238L167 249L144 247L130 262L146 261Z M169 250L199 223L236 246L202 234L189 249L206 246L159 268Z M232 272L278 226L302 242L276 238L267 255Z" fill="#5378a2"/>
    <path d="M0 238L78 270L147 304L239 278L286 273L348 243L400 213V400H0Z" fill="#0c2543"/>
    <path d="M38 278L126 302L180 293L214 294L265 312L360 254V400H0Z" fill="#203f63"/>
    <path d="M67 350L127 313L186 301L164 312L141 318L168 322L228 292L217 304L200 312L285 289L300 301L195 349Z" fill="#45678b"/>
    <g fill="#0c2340">${forest(0,20,115,254,304,45)}${forest(4,261,380,311,252,50)}</g>
    <g fill="#061831">
      <path d="M0 257L99 300L122 320L204 341L261 311L289 301L400 229V400H0Z"/>
      ${forest(11,28,125,287,323,55)}${forest(3,232,373,334,265,68)}
    </g>
    <path d="M55 380L144 328L175 320L237 336L332 299L302 384Z" fill="#0a2141"/>
    <path d="M110 375L145 338L176 330L202 334L170 337L136 375Z" fill="#35557f"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="${trail}" stroke="#0a1f3a" stroke-width="5" opacity=".56"/>
      <polyline points="${trail}" stroke="#ffe8b7" stroke-width="2.1" stroke-dasharray="3 7"/>
      <polyline class="ascent" points="${trail}" stroke="#ffd382" stroke-width="2.7" stroke-dasharray="${total*pos} ${total+2}"/>
    </g>
    ${[0,.25,.5,.75].map(k=>{const [cx,cy]=at(k);return `<circle class="camp" cx="${cx}" cy="${cy}" r="3.5" fill="${k<=pos?'#ffcd72':'#163451'}" stroke="#fff3ca" stroke-width="1.5"/>`}).join('')}
    <path d="M211 95V58" stroke="#fff0bd" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M212 57C224 53 232 69 249 58L242 69L249 77C233 89 226 70 212 76Z" fill="${ink('sun')}"/>
    <path d="M212 57C224 53 232 69 249 58L242 69C229 78 224 61 212 66Z" fill="#fbbe58"/>
    <circle class="beacon" cx="${x}" cy="${y}" r="25" fill="${ink('beacon')}"/>
    <circle class="beacon" cx="${x}" cy="${y}" r="8" fill="#ffb534" stroke="#fff5d0" stroke-width="2.2"/>
    <circle class="beacon" cx="${x}" cy="${y}" r="3.4" fill="#fff9db"/>
  </g>
  <circle cx="200" cy="200" r="172" fill="none" stroke="${ink('rim')}" stroke-width="1.25" opacity=".65"/>
 </svg>`;
}
