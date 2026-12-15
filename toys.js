// The studio illustrations have transparent silhouettes and family-specific reactions.
export const names = ['Rainbow Bubble','Jelly Cutie','Little Grump','Marshmallow Cloud','Fruit Friends','Twinkle Star','Balloon Buddy','Mega Cutie'];
const root = new URL('./assets/toys/', import.meta.url).href;
let customCharacter=null;
export function setCustomCharacter(character){
  const name=String(character?.name||'My Character').trim().replace(/[<>]/g,'').slice(0,30)||'My Character';
  const image=String(character?.image||'');
  if(!/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(image))throw Error('Custom character must be a local PNG sticker.');
  customCharacter={name,image};names[8]=name;return customCharacter;
}

// Mosquito silhouette is based on the cover's grey body, pale blue wings and
// brown rounded outlines. The head and proboscis point up, like the roach.
export function mosquitoToy() {
  return `<span class="mosquito-toy" aria-hidden="true"><svg viewBox="0 0 200 200" fill="none">
    <ellipse cx="100" cy="177" rx="31" ry="6" fill="#68482d" opacity=".10"/>
    <g stroke="#69432d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M84 103 60 101 52 117M83 122 59 130 48 147M86 140 67 155 70 172M116 103 140 101 148 117M117 122 141 130 152 147M114 140 133 155 130 172"/>
      <ellipse cx="100" cy="127" rx="18" ry="40" fill="#a6998f"/>
      <path d="M85 113q15 6 30 0M83 131q17 7 34 0M87 149q13 6 26 0" stroke="#726158" stroke-width="3" opacity=".7"/>
      <g class="mosquito-wings" fill="#d3eaf0" stroke-width="5">
        <path d="M96 106C48 108 16 71 27 53c12-20 49 4 69 53Z"/>
        <path d="M104 106c48 2 80-35 69-53-12-20-49 4-69 53Z"/>
        <path d="M89 99 43 63M111 99l46-36" stroke="#a6c7d1" stroke-width="3"/>
      </g>
      <circle cx="100" cy="82" r="23" fill="#d3c9bd"/>
      <path d="m96 61 4-37 7 39" fill="#b5a08d" stroke-width="5"/>
      <path d="M88 64 79 47M112 64l9-17" stroke-width="4"/>
    </g>
    <ellipse cx="91" cy="79" rx="3.4" ry="5.2" fill="#69432d"/>
    <ellipse cx="109" cy="79" rx="3.4" ry="5.2" fill="#69432d"/>
  </svg></span>`;
}
export function getCustomCharacter(){return customCharacter;}
export function toy(index) {
  if(index===8&&customCharacter)return `<span class="ps-toy ps-custom" aria-hidden="true"><img draggable="false" alt="" src="${customCharacter.image}"></span>`;
  const i = Number.isInteger(index) && names[index] ? index : 0;
  return `<span class="ps-toy ps-toy-${i}" aria-hidden="true"><img class="ps-idle" draggable="false" alt="" src="${root}${i}.webp"><img class="ps-react" draggable="false" alt="" src="${root}${i===1?'8':i+'-react'}.webp"></span>`;
}
if(typeof document!=='undefined' && !document.querySelector('#ps-toy-style')){
  const style=document.createElement('style');
  style.id='ps-toy-style';
  style.textContent=`
  .ps-toy{display:inline-block;position:relative;width:100%;aspect-ratio:1;line-height:0;pointer-events:none;user-select:none}
  .ps-toy>img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none}
  .ps-react{opacity:0}
  :is(.compressed,.hit,.contact)>.ps-toy>.ps-react{opacity:1}
  :is(.compressed,.hit,.contact)>.ps-toy>.ps-idle{opacity:0}
  .approach>.ps-toy{filter:brightness(1.045)}
  .ps-custom>img{filter:drop-shadow(0 .18rem .15rem #16213b35)}
  `;
  document.head.append(style);
}

// Rounded vector mascot: deliberately stylized, consistent across emoji fonts.
export function roachToy(index=0){
 const shell=['#aa7040','#c58a50','#936044','#d19b58'][index%4];
 return `<span class="roach-toy" aria-hidden="true"><svg viewBox="0 0 200 200" fill="none"><ellipse cx="100" cy="171" rx="39" ry="8" fill="#466363" opacity=".12"/><g class="roach-legs" stroke="#724a32" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M73 88 49 77 38 87M69 111 41 112 34 125M73 137 53 149 49 163M127 88 151 77 162 87M131 111 159 112 166 125M127 137 147 149 151 163"/></g><path d="M85 62Q69 20 48 26M115 62Q131 20 152 26" stroke="#724a32" stroke-width="5" stroke-linecap="round"/><ellipse cx="100" cy="117" rx="40" ry="53" fill="${shell}" stroke="#70472e" stroke-width="4"/><path d="M100 84v78M74 111q26 13 52 0M76 137q24 10 48 0" stroke="#70472e" stroke-width="3" opacity=".5"/><ellipse cx="100" cy="73" rx="29" ry="25" fill="#d9a568" stroke="#70472e" stroke-width="4"/><path d="M81 101q-7 15-4 25" stroke="#ffe0a3" stroke-width="6" stroke-linecap="round" opacity=".55"/></svg></span>`;
}

