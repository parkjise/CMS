// 거인소프트 2차 비교실 전용. 브랜드나 외부 파일을 참조하지 않는 제품 일러스트.
const uri = (view, body) =>
  'data:image/svg+xml;base64,' +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + view + '">' + body + '</svg>'
  ).toString('base64')
const palette = [
  '#193d7c',
  '#513764',
  '#c91a43',
  '#ea7538',
  '#70782f',
  '#8bb3df',
  '#35ada0',
  '#1f2426',
  '#ded3c5',
  '#965f48',
]
const illustrations = {}
for (const [i, color] of palette.entries()) {
  const ink = palette[(i + 3) % palette.length]
  const tube = `<path d="M-61 65H61L46 311Q46 324 19 328H-19Q-46 324 -46 311Z" fill="#f5f1df"/><path d="M-61 74H61M-61 79H61M-61 84H61" stroke="#aaa"/>
 <path d="M-58 110H58L55 160H-55ZM-52 230H52L50 266H-50Z" fill="${ink}"/><path d="M-25 328h50v42h-50z" fill="#262423"/>
 <text y="201" text-anchor="middle" font-size="18" fill="#181e22" font-weight="700" font-family="serif">ATELIER</text><text y="219" text-anchor="middle" font-size="10">N° 0${i + 1}</text><path d="M-60 66H60L45 320H-45Z" fill="url(#shine)"/>`
  const jar = `<rect x="-99" y="142" width="198" height="194" rx="25" fill="${ink}"/><rect x="-103" y="108" width="206" height="55" rx="8" fill="#222"/><rect x="-99" y="186" width="198" height="110" fill="#f7f4e8"/><text text-anchor="middle" y="242" font-family="serif" font-size="25">ATELIER</text><text text-anchor="middle" y="268" font-size="11" letter-spacing="4">PIGMENT</text><rect x="-102" y="109" width="204" height="225" rx="12" fill="url(#shine)"/>`
  const pencils = Array.from(
    { length: 8 },
    (_, j) =>
      `<g transform="translate(${-145 + j * 42} ${60 + ((j * 97) % 170)})"><path d="M-16 0L0 -50L16 0" fill="#e6ceb2"/><path d="M-5 -34L0 -50L5 -34" fill="${palette[j]}"/><rect x="-16" width="32" height="430" fill="${palette[j]}"/><rect x="-16" width="32" height="430" fill="url(#shine)"/></g>`
  ).join('')
  illustrations['art:' + i] = uri(
    '0 0 400 400',
    `<defs><linearGradient id="shine"><stop stop-opacity=".3"/><stop offset=".24" stop-color="white" stop-opacity=".35"/><stop offset=".6" stop-color="white" stop-opacity=".05"/><stop offset=".95" stop-opacity=".27"/></linearGradient></defs><rect width="400" height="400" fill="${color}"/><g transform="translate(200 0)"><ellipse cy="369" rx="118" ry="8" fill="#000" opacity=".13"/>${i === 2 || i === 8 ? jar : i === 6 || i === 7 || i === 9 ? pencils : '<g transform="rotate(' + (i % 2 ? 9 : -5) + ' 0 200)">' + tube + '</g>'}</g>`
  )
}
illustrations['art:lab'] = uri(
  '0 0 1440 900',
  `<defs>
<linearGradient id="glass"><stop stop-color="#5e6847"/><stop offset=".1" stop-color="#fff"/><stop offset=".24" stop-color="#bec4aa" stop-opacity=".25"/><stop offset=".7" stop-color="#fff" stop-opacity=".7"/><stop offset=".95" stop-color="#8a8d75"/><stop offset="1" stop-color="#fff"/></linearGradient>
<radialGradient id="leaf"><stop stop-color="#b4cd59"/><stop offset="1" stop-color="#658229"/></radialGradient>
</defs><rect width="1440" height="900" fill="#e6e5df"/><ellipse cx="1220" cy="806" rx="245" ry="18" fill="#a6a599" opacity=".48"/>
<path d="M1183 335H1284Q1249 418 1392 768Q1404 820 1070 791Q1045 789 1068 730Q1198 437 1183 335Z" stroke="#989780" stroke-width="3" fill="url(#glass)"/>
<ellipse cx="1233" cy="334" rx="54" ry="9" fill="none" stroke="#adb099" stroke-width="7"/>
<path d="M1100 680Q1233 713 1355 682L1390 773Q1310 803 1060 780Z" fill="#a8b478" opacity=".52"/>
<path d="M1184 777Q1274 367 1220 265" stroke="#7f982c" stroke-width="8" fill="none"/>
<g transform="translate(1220 262) rotate(28)"><ellipse rx="146" ry="67" fill="url(#leaf)"/>${Array.from({ length: 30 }, (_, i) => '<path d="M0 5L' + 140 * Math.cos(i * 0.21) + ' ' + 64 * Math.sin(i * 0.21) + '" stroke="#d5ef9a" opacity=".5" stroke-width="2"/>').join('')}</g>`
)
module.exports = illustrations
