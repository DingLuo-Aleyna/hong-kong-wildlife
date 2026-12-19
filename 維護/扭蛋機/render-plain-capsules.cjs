// Rebuild the animal-free capsule sprite using local vector rendering.
// Run from Version2 with node 維護/扭蛋機/render-plain-capsules.cjs.
const sharp = require('sharp');
const path = require('node:path');

const palettes = [
  ['#c7e3e7', '#87b5bc', '#507f87'],
  ['#f9dc8e', '#d8ad51', '#8f784c'],
  ['#b9deee', '#70a9c3', '#527b8a'],
  ['#b7e1cb', '#71b99b', '#507e6a'],
  ['#f8da8e', '#d4a650', '#8f774b'],
  ['#c0dce9', '#81acc5', '#557d90'],
  ['#f4c5b9', '#d99b90', '#996f69'],
  ['#cde1ab', '#98bd79', '#69865e']
];

function capsule([light, middle, dark], index) {
  const id = `c${index}`;
  const outline = 'M192 17C289 13 367 91 368 188C373 288 298 365 199 369C100 375 19 301 16 203C11 105 91 22 192 17Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" viewBox="0 0 384 384">
    <defs>
      <clipPath id="${id}clip"><path d="${outline}"/></clipPath>
      <radialGradient id="${id}body" cx=".34" cy=".24" r=".79">
        <stop stop-color="#fffcef"/><stop offset=".24" stop-color="${light}"/>
        <stop offset=".62" stop-color="${light}"/><stop offset=".86" stop-color="${middle}"/>
        <stop offset="1" stop-color="${dark}"/>
      </radialGradient>
      <radialGradient id="${id}glass" cx=".53" cy=".21" r=".8">
        <stop stop-color="#ffffff" stop-opacity=".56"/>
        <stop offset=".6" stop-color="#f6ffff" stop-opacity=".12"/>
        <stop offset="1" stop-color="${dark}" stop-opacity=".29"/>
      </radialGradient>
      <radialGradient id="${id}wash" cx=".36" cy=".39" r=".7">
        <stop stop-color="#fff9d8" stop-opacity=".48"/>
        <stop offset="1" stop-color="#fff9d8" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${id}rim" x1=".1" y1="0" x2=".9" y2="1">
        <stop stop-color="#fffff0"/><stop offset=".35" stop-color="#e7f7f0"/>
        <stop offset=".67" stop-color="${dark}"/><stop offset="1" stop-color="#f5ecca"/>
      </linearGradient>
      <filter id="${id}paper" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency=".026 .034" numOctaves="5" seed="${index + 7}"/>
        <feColorMatrix type="saturate" values="0"/>
      </filter>
      <filter id="${id}soft"><feGaussianBlur stdDeviation="4.5"/></filter>
    </defs>
    <path d="${outline}" fill="url(#${id}body)" stroke="${dark}" stroke-width="3.5"/>
    <g clip-path="url(#${id}clip)">
      <path d="M8 199Q159 255 379 204V390H8Z" fill="${middle}" opacity=".65"/>
      <ellipse cx="192" cy="207" rx="174" ry="37" fill="${middle}" opacity=".33"/>
      <path d="M26 203Q187 148 360 204" fill="none" stroke="${middle}" stroke-width="4" opacity=".16"/>
      <path d="M30 225Q179 284 357 221Q343 338 212 355Q80 367 30 225Z" fill="url(#${id}wash)"/>
      <path d="M33 277Q91 319 171 315T352 275" fill="none" stroke="${light}" stroke-width="21" opacity=".23"/>
      <path d="M46 136Q88 38 196 43Q308 44 344 141Q315 109 291 110Q236 133 209 106Q139 67 46 136Z" fill="#ffffef" opacity=".14"/>
      <path d="M46 232C91 259 218 277 329 235Q254 303 140 279Q74 265 46 232Z" fill="${dark}" opacity=".12" filter="url(#${id}soft)"/>
      <path d="M27 206Q148 250 365 204" fill="none" stroke="${dark}" stroke-width="6.5" opacity=".32"/>
      <path d="M27 209Q165 259 365 208" fill="none" stroke="#fff9db" stroke-width="4.5" opacity=".59"/>
      <path d="${outline}" fill="url(#${id}glass)"/>
      <rect x="8" y="8" width="370" height="370" filter="url(#${id}paper)" opacity=".32" style="mix-blend-mode:soft-light"/>
      <path d="M42 130C54 70 130 24 224 31Q164 20 114 40Q57 64 42 130Z" fill="#fffdf3" opacity=".65"/>
      <path d="M70 112Q90 62 151 47" stroke="#ffffff" stroke-width="32" stroke-linecap="round" fill="none" opacity=".25" filter="url(#${id}soft)"/>
      <path d="M54 122C48 113 66 83 89 68C101 60 110 65 104 79C96 98 65 137 54 122Z" fill="#fffef6" opacity=".95"/>
      <path d="M103 57Q108 47 124 46Q136 47 123 56Q107 65 103 57Z" fill="#fffef7" opacity=".94"/>
      <path d="M42 147Q44 130 57 128Q69 130 56 150Q41 166 42 147Z" fill="#fffef4" opacity=".85"/>
      <path d="M300 87Q324 100 335 144Q337 159 324 150Q304 130 295 99Q292 86 300 87Z" fill="#ffffff" opacity=".8"/>
      <path d="M315 161Q329 175 328 193" stroke="#fffdf0" stroke-width="7" stroke-linecap="round" opacity=".48" fill="none"/>
      <path d="M54 281Q85 337 150 343" stroke="#fff8db" stroke-width="9" stroke-linecap="round" opacity=".50" fill="none"/>
      <path d="M216 347Q283 338 317 298" stroke="${dark}" stroke-width="12" opacity=".12" stroke-linecap="round" fill="none"/>
      <path d="${outline}" fill="none" stroke="url(#${id}rim)" stroke-width="14" opacity=".81"/>
      <path d="M37 133Q62 34 179 27M35 250Q68 343 164 358M241 354Q330 327 353 251" fill="none" stroke="#fffef0" stroke-width="3" stroke-linecap="round" opacity=".73"/>
    </g>
    <path d="${outline}" fill="none" stroke="${dark}" stroke-width="2.4" opacity=".68"/>
  </svg>`;
}

(async () => {
  const source = path.resolve(__dirname, '../../扭蛋機/capsules.webp');
  const sprites = await Promise.all(palettes.map(async (palette, index) => {
    const base = await sharp(Buffer.from(capsule(palette, index)))
      .extract({left:12,top:12,width:360,height:360}).resize(384,384).png().toBuffer();
    // Keep the existing painted rim and edge reflections, outside all animal artwork.
    const edge = await sharp(source)
      .extract({left:index % 4 * 190,top:Math.floor(index / 4) * 190,width:190,height:190})
      .resize(384,384).ensureAlpha().raw().toBuffer();
    for (let y=0; y<384; y++) for (let x=0; x<384; x++) {
      const offset=(y*384+x)*4;
      const radius=Math.hypot(x-192,y-192);
      const rim=Math.min(1,Math.max(0,(radius-161)/13));
      edge[offset+3]=Math.round(edge[offset+3]*rim);
    }
    const overlay=await sharp(edge,{raw:{width:384,height:384,channels:4}}).png().toBuffer();
    return {
      input:await sharp(base).composite([{input:overlay}]).png().toBuffer(),
      left:index % 4 * 384,
      top:Math.floor(index / 4) * 384
    };
  }));
  await sharp({create:{width:1536,height:768,channels:4,background:'#00000000'}})
    .composite(sprites).webp({quality:94,alphaQuality:100})
    .toFile(path.resolve(__dirname, '../../扭蛋機/plain-capsules.webp'));
  console.log('Rendered eight animal-free capsule shells.');
})().catch(error => { console.error(error); process.exitCode = 1; });
