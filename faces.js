// The brush strokes are outlines, so the markings are independent of local fonts.
const tileFaces = (() => {
  const ink = '#142f4c', blue = '#144380', green = '#007358', red = '#bd3029'
  const cream = '#fff7de', gold = '#e8a133'
  const path = (d, color = ink) => `<path fill="${color}" d="${d}"/>`
  const circle = (r, color, x = 0, y = 0) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
  const group = (transform, content) => `<g transform="${transform}">${content}</g>`
  const spin = (n, content) => Array.from({length:n}, (_, i) =>
    group(`rotate(${i * 360 / n})`, content)).join('')

  // Numbers and 萬
  const numbers = [
    'M5 19 Q15 20 42 16 L47 14 Q54 15 55 20 Q54 22 50 22 Q30 21 11 26 Q7 25 5 19Z',
    'M13 10 Q23 11 39 7 Q45 6 47 11 Q47 13 43 13 L19 16 Q15 16 13 10Z M5 27 Q18 28 42 24 L47 22 Q54 24 55 29 Q54 31 50 30 Q29 29 11 33 Q7 32 5 27Z',
    'M11 7 Q22 8 40 4 Q46 4 48 8 Q48 10 45 10 L16 13 Q13 12 11 7Z M15 18 Q23 19 38 15 Q45 15 45 20 L20 23 Q16 22 15 18Z M5 29 Q13 30 42 27 L47 25 Q55 26 55 31 Q54 33 50 32 Q28 31 11 35 Q7 34 5 29Z',
    'M7 7 Q10 6 14 9 L16 33 Q14 37 10 32Z M11 9 L44 6 L47 4 L54 8 L52 13 L49 32 Q47 36 43 33 L44 11 L12 14Z M21 12 L28 11 Q27 25 15 28 Q22 22 21 12Z M32 11 L38 10 L37 18 Q37 21 43 20 L46 24 Q32 28 32 20Z M12 29 L46 27 L47 32 L13 34Z',
    'M10 7 Q20 8 42 4 Q49 4 49 9 L15 12 Q12 12 10 7Z M24 9 L32 8 L24 31 L17 31 Q23 18 24 9Z M13 18 L38 15 L41 13 L47 17 L45 21 L42 30 L35 30 L38 20 L17 23Z M5 29 Q18 30 45 26 L48 25 Q55 26 55 32 Q29 31 10 35 Q7 34 5 29Z',
    'M23 4 Q35 3 35 10 Q33 15 29 13Z M5 15 Q17 16 44 12 L47 11 Q55 12 55 18 Q33 17 10 21 Q7 20 5 15Z M18 22 Q25 22 26 26 Q19 34 7 35 Q16 28 18 22Z M35 21 Q51 24 51 32 Q49 36 45 34Z',
    'M4 18 Q16 18 43 11 L47 9 Q54 9 55 14 Q53 16 48 16 Q28 18 11 24 Q6 23 4 18Z M20 5 Q25 3 31 7 L29 23 Q29 30 39 29 L45 28 L48 20 L52 29 Q55 35 37 35 Q22 35 22 26 L23 10Z',
    'M17 10 Q24 10 27 14 Q24 26 5 35 Q17 21 17 10Z M30 6 L37 5 Q41 21 56 30 Q52 34 44 34 Q35 23 34 13Z',
    'M20 5 Q26 3 31 7 L28 16 Q24 31 6 36 Q20 24 22 10Z M6 15 Q15 16 37 11 L40 9 L47 13 Q41 23 42 27 Q42 30 49 28 L52 20 L55 30 Q55 36 42 35 Q33 35 35 26 L37 16 L12 21 Q8 20 6 15Z',
  ]
  const wan = path(
    'M6 41 Q18 42 47 39 Q53 38 54 43 Q30 43 10 46Z ' +
    'M16 37 L23 38 L24 48 L20 48Z M38 36 L45 38 L37 47 L34 47Z ' +
    'M13 48 L18 49 L20 61 L15 61Z M17 49 L42 47 L45 46 L50 49 L46 60 L40 60 L42 50 L17 52Z ' +
    'M18 54 L44 52 L44 55 L19 57Z M17 59 L44 57 L44 60 L17 62Z ' +
    'M8 63 L14 64 L15 75 Q13 79 9 75Z M13 64 L46 61 L49 60 L54 63 L52 73 Q52 76 48 78 L42 73 L46 73 L47 65 L14 67Z ' +
    'M27 50 L33 50 L32 71 L27 71Z M17 70 L39 68 L40 71 L20 74Z M36 66 Q43 67 44 72 L41 74Z', red)

  const honors = [
    // 東
    path('M6 17 Q18 18 46 13 Q53 13 54 19 Q36 18 11 23Z ' +
      'M11 26 L18 28 L20 48 L15 49Z M16 27 L43 24 L46 22 L51 26 L48 46 L42 48 L43 30 L16 32Z ' +
      'M16 36 L44 33 L44 38 L17 40Z M17 44 L45 41 L45 46 L17 49Z ' +
      'M24 7 Q28 5 35 9 L33 15 L33 65 Q33 73 29 74 Q26 72 26 65 L27 12Z ' +
      'M25 45 L32 48 Q22 64 3 67 Q18 57 25 45Z M31 46 Q42 56 57 60 L47 66 Q39 63 30 49Z'),
    // 南
    path('M5 17 Q17 18 46 13 Q53 12 55 19 Q33 18 10 23Z ' +
      'M26 6 Q33 5 37 10 L30 30 L24 31 Q29 15 26 6Z ' +
      'M8 28 L16 30 L16 66 Q14 73 10 68Z M12 29 L45 26 L48 24 L54 28 L52 34 L52 64 Q52 72 46 74 L37 65 L44 66 L45 32 L12 35Z ' +
      'M19 36 Q29 36 28 43 L24 45Z M35 33 L42 36 L32 45 L30 44Z ' +
      'M17 45 L39 42 L42 47 L20 50Z M17 54 L40 51 L43 56 L20 59Z M26 48 L33 47 L32 68 L29 71 L27 67Z'),
    // 西
    path('M5 15 Q15 16 45 11 L49 10 Q55 12 56 16 Q54 18 50 17 Q29 17 10 21Z ' +
      'M6 29 L14 31 L16 65 Q14 72 10 67Z M12 31 L45 27 L48 25 L55 30 L53 35 L50 65 Q48 71 43 67 L45 33 L12 37Z ' +
      'M21 18 L28 17 L27 33 Q26 48 14 54 Q22 42 21 32Z M33 17 L40 16 L38 41 Q38 46 44 44 L47 50 Q31 54 31 44Z ' +
      'M13 60 L46 57 L47 64 L14 66Z'),
    // 北
    path('M16 12 Q20 10 26 15 L25 29 L25 63 Q24 71 20 71 L17 65 L18 17Z ' +
      'M4 32 Q11 32 20 27 L21 34 L9 39Z M3 55 Q9 55 21 45 L21 51 L10 62 Q6 61 3 55Z ' +
      'M29 11 Q34 9 40 13 Q37 26 37 53 Q36 61 45 60 L49 59 L52 46 L56 62 Q56 68 42 68 Q29 68 30 55 L32 18Z ' +
      'M47 22 Q53 25 55 30 L35 40 L35 36 Q45 28 47 22Z'),
    // 中
    path('M6 22 L14 24 L16 53 Q14 59 10 55Z M11 24 L45 21 L48 19 L55 24 L53 30 L50 52 Q47 57 43 54 L44 28 L12 31Z ' +
      'M13 47 L47 44 L47 51 L14 54Z M23 6 Q28 4 36 9 L34 15 L34 64 Q33 74 29 75 Q26 73 26 65 L26 13Z', red),
    // 發
    path('M8 13 L23 10 L26 8 L32 12 Q22 31 3 36 Q17 25 22 15 L12 19Z M5 21 Q15 19 14 25 L11 28Z ' +
      'M29 8 Q40 23 57 28 L48 34 Q37 29 27 11Z M39 7 L45 11 L34 17 L33 15Z M48 14 L54 18 L40 23 L40 21Z ' +
      'M10 35 L22 33 L25 31 L29 35 L26 47 L20 47 L21 38 L13 40Z M10 44 L25 42 L25 47 L15 49 L13 54 L23 52 L26 50 L29 54 L26 66 Q25 73 18 74 L12 67 L19 67 L21 57 L11 60 L7 56Z ' +
      'M32 32 L37 33 L43 31 L46 30 L49 34 L47 40 L54 40 L55 44 Q41 48 41 41 L42 36 L38 37 Q38 44 28 48 Q33 40 32 32Z ' +
      'M30 49 L45 47 L48 45 L53 50 Q45 68 26 73 Q39 63 44 52 L33 54Z M32 54 Q43 63 57 66 L50 72 Q41 70 31 56Z',green),
    // 白
    `<rect x="10" y="11" width="40" height="58" rx="1.8" fill="none" stroke="${blue}" stroke-width="6"/>
     <rect x="15.5" y="16.5" width="29" height="47" fill="none" stroke="${blue}" stroke-width="1.7"/>` +
    [0, 180].map(angle => group(`rotate(${angle} 30 40)`,
      path('M18 9H21L18 13H15Z M23 9H26L23 13H20Z M28 9H31L28 13H25Z M33 9H36L33 13H30Z M38 9H41L38 13H35Z M43 9H46L43 13H40Z M8 30L12 27V30L8 33Z M8 35L12 32V35L8 38Z M8 40L12 37V40L8 43Z M8 45L12 42V45L8 48Z M8 50L12 47V50L8 53Z',cream))).join('')
  ]

  // A floral medallion for one circle, simpler cut rings on the other tiles.
  const rosette = group('translate(30 40)',
    circle(25.5, ink) + circle(23.8, cream) + circle(22.6, green) +
    spin(12, path('M0-21.8 Q6-18 0-12 Q-6-18 0-21.8Z', cream) +
      path('M0-20 Q3-18 0-14 Q-3-18 0-20Z',blue)) +
    circle(13.3, cream) + circle(12.1, red) +
    spin(8, path('M0-10.5 Q4-6 0-4 Q-4-6 0-10.5Z', cream)) +
    circle(3.2, gold) + circle(1.7, red))
  function dot(x,y,r,color) {
    return group(`translate(${x} ${y}) scale(${r / 10})`,
      circle(10, color) + circle(7, cream) + circle(5.8,color) + circle(2.3,cream))
  }
  const grid = (xs,ys,create) => ys.map((y,j) =>
    xs.map((x,i) => create(x,y,i,j)).join('')).join('')
  const dots = [
    rosette,
    dot(30,23,14,green) + dot(30,57,14,blue),
    dot(17,18,11,blue) + dot(30,40,11,red) + dot(43,62,11,green),
    grid([17,43],[23,57],(x,y,i,j) => dot(x,y,11.6,i===j ? blue : green)),
    grid([16,44],[18,62],(x,y) => dot(x,y,10.8,blue)) + dot(30,40,11.5,red),
    grid([17,43],[17,40,63],(x,y,i,j) => dot(x,y,10.3,j ? red : green)),
    dot(14,14,8.3,green)+dot(30,23,8.3,green)+dot(46,32,8.3,green)+
      grid([17,43],[48,66],(x,y) => dot(x,y,8.1,red)),
    grid([18,42],[13,31,49,67],(x,y) => dot(x,y,8.2,blue)),
    grid([12.5,30,47.5],[18,40,62],(x,y,i,j) => dot(x,y,8,[green,red,blue][j])),
  ]

  // One bamboo is a bird. Its folded wing and tail use separate colour inlays.
  const bird =
    path('M22 18 Q14 15 15 7 Q19 9 21 13 Q21 6 26 5 Q28 10 25 15 Q31 8 35 12 L26 20Z',red) +
    path('M14 21 L4 25 L15 28Z',red) +
    path('M23 47 L23 60 L16 64 L27 62 L28 48Z M32 48 L32 58 L28 62 L39 60 L36 58 L36 48Z',red) +
    path('M14 29 Q9 17 19 15 Q28 12 32 24 L35 31 Q49 40 54 63 L39 52 Q30 58 18 51 Q5 43 14 29Z',green) +
    path('M14 28 Q26 31 24 21 Q30 26 26 33 Q18 34 16 42 Q15 35 12 34Z',cream) +
    circle(4.1,cream,18.8,21.8) + circle(2.5,ink,18.3,21.8) + circle(.8,cream,17.6,21) +
    path('M8 69 Q24 63 53 62 Q31 67 8 72Z',green) +
    path('M19 41 Q24 26 40 36 Q50 42 55 63 L42 55 L51 73 Q33 64 29 53 Q17 51 19 41Z',cream) +
    path('M21 42 C24 28 43 31 52 58 Q41 49 33 51 Q19 50 21 42Z M31 52 Q42 51 48 69 Q36 61 31 52Z',blue) +
    path('M23 41 Q29 30 40 39 Q32 36 30 44 Q24 47 23 41Z',green) +
    path('M24 41 Q28 34 36 37 Q31 37 29 42 Q26 45 24 41Z',gold) +
    path('M31 47 Q34 36 45 47 Q37 43 31 47Z M35 54 L44 64 L39 56Z',cream) +
    path('M11 36 Q12 48 25 53 Q9 53 11 36Z',red)
  function bamboo(x,y,length,color,angle=0) {
    const scale = length / 24
    return group(`translate(${x} ${y}) rotate(${angle}) scale(${angle ? .73 * scale : scale} ${scale})`,
      path('M-5-9 Q-6-12 0-12 Q6-12 5-9 L4-7 L4-2 Q6 0 4 2 L4 7 L5 9 Q6 12 0 12 Q-6 12-5 9 L-4 7 L-4 2 Q-6 0-4-2 L-4-7Z',color) +
      path('M-3-9 Q0-10 3-9 Q0-8-3-9Z M-2.5-7 H-1 V-2 H-2.5Z M-3 0 Q0-1.4 3 0 Q0 1.4-3 0Z M-2.5 2 H-1 V7 H-2.5Z M-3 9 Q0 8 3 9 Q0 10-3 9Z',cream))
  }
  const bams = [
    bird,
    bamboo(30,23,30,green) + bamboo(30,57,30,green),
    bamboo(30,23,29,blue) + bamboo(18,57,29,green) + bamboo(42,57,29,green),
    grid([18,42],[23,57],(x,y,i,j) => bamboo(x,y,29,i===j ? green : blue)),
    grid([13,47],[23,57],(x,y) => bamboo(x,y,28,green)) + bamboo(30,40,28,red),
    grid([13,30,47],[23,57],(x,y,i,j) => bamboo(x,y,28,j ? blue : green)),
    bamboo(30,17,20,red) +
      grid([13,30,47],[40,63],(x,y) => bamboo(x,y,20,green)),
    grid([10.5,23.5,36.5,49.5],[24,56],(x,y,i,j) =>
      bamboo(x,y,25,i===0 || i===3 ? blue : green,(i+j)%2 ? -15 : 15)),
    grid([13,30,47],[17,40,63],(x,y,i) => bamboo(x,y,20,[green,red,blue][i])),
  ]
  const characters = numbers.map(d => group('translate(2 4) scale(.933 .9)',path(d)+wan))
  return [...characters, ...dots, ...bams, ...honors].map(content =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80" width="100%" height="100%" aria-hidden="true" focusable="false">${content}</svg>`)
})()

export function face(tile) { return tileFaces[tile] || '' }
