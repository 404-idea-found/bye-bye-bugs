// The studio illustrations have transparent silhouettes and family-specific reactions.
export const names = ['Rainbow Bubble','Jelly Cutie','Little Grump','Marshmallow Cloud','Fruit Friends','Twinkle Star','Balloon Buddy','Mega Cutie'];
const root = new URL('./assets/toys/', import.meta.url).href;
export function toy(index) {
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
  `;
  document.head.append(style);
}
