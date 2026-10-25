// Globe en points + attaques simulées. Les "attaques" sont une SIMULATION pédagogique (données fictives).
const CITIES = [
  ['Paris','France',48.85,2.35],['Lyon','France',45.76,4.84],['New York','États-Unis',40.71,-74.0],
  ['São Paulo','Brésil',-23.55,-46.63],['Lagos','Nigéria',6.52,3.38],['Le Caire','Égypte',30.04,31.24],
  ['Moscou','Russie',55.75,37.62],['Mumbai','Inde',19.07,72.87],['Pékin','Chine',39.9,116.4],
  ['Tokyo','Japon',35.68,139.69],['Sydney','Australie',-33.87,151.21],['Johannesburg','Afrique du Sud',-26.2,28.04],
  ['Mexico','Mexique',19.43,-99.13],['Toronto','Canada',43.65,-79.38],['Berlin','Allemagne',52.52,13.4],
  ['Dakar','Sénégal',14.69,-17.45],['Séoul','Corée du Sud',37.57,126.98],['Istanbul','Turquie',41.01,28.98],
  ['Casablanca','Maroc',33.57,-7.59],['Jakarta','Indonésie',-6.2,106.85],['Santiago','Chili',-33.45,-70.67],
  ['Londres','Royaume-Uni',51.5,-0.12],['Abidjan','Côte d\'Ivoire',5.36,-4.0],['Dubaï','Émirats',25.2,55.27],
  ['Madrid','Espagne',40.42,-3.7],['Rome','Italie',41.9,12.5],['Varsovie','Pologne',52.23,21.01],['Kiev','Ukraine',50.45,30.52],
  ['Nairobi','Kenya',-1.29,36.82],['Addis-Abeba','Éthiopie',9.03,38.74],['Alger','Algérie',36.75,3.06],['Tunis','Tunisie',36.8,10.18],
  ['Bangkok','Thaïlande',13.75,100.5],['Singapour','Singapour',1.35,103.82],['Manille','Philippines',14.6,120.98],['Hanoï','Vietnam',21.03,105.85],
  ['Karachi','Pakistan',24.86,67.0],['Téhéran','Iran',35.69,51.39],['Riyad','Arabie saoudite',24.71,46.68],['Tel Aviv','Israël',32.08,34.78],
  ['Los Angeles','États-Unis',34.05,-118.24],['Chicago','États-Unis',41.88,-87.63],['Miami','États-Unis',25.76,-80.19],['Vancouver','Canada',49.28,-123.12],
  ['Bogotá','Colombie',4.71,-74.07],['Lima','Pérou',-12.05,-77.04],['Buenos Aires','Argentine',-34.6,-58.38],['Montréal','Canada',45.5,-73.57],
  ['Auckland','Nouvelle-Zélande',-36.85,174.76],['Perth','Australie',-31.95,115.86],['Stockholm','Suède',59.33,18.07],['Bruxelles','Belgique',50.85,4.35],
  ['Kinshasa','RD Congo',-4.44,15.27],['Luanda','Angola',-8.84,13.23],['Accra','Ghana',5.6,-0.19],['Delhi','Inde',28.61,77.21]
];
const ACCENT = '#ffffff';
const KINDS = ['Phishing','Ransomware','Vol de mot de passe','Malware','Usurpation de compte'];
const rnd = n => Math.floor(Math.random() * n);
const fakeIP = () => `${[185,92,45,103,77,198][rnd(6)]}.${rnd(256)}.${rnd(256)}.${rnd(256)}`;

function startGlobe(el, onEvent) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Machine modeste (peu de coeurs / peu de mémoire / mobile) : moins d'arcs, moins de pixels.
  const low = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 8) <= 4 || matchMedia('(max-width: 700px)').matches;
  const w = () => el.clientWidth, h = () => el.clientHeight;
  const globe = Globe()(el)
    .width(w()).height(h())
    .backgroundColor('rgba(0,0,0,0)')
    .showGlobe(true).showAtmosphere(true).atmosphereColor(ACCENT).atmosphereAltitude(0.2)
    // Terres émergées : nuage de points fusionné (un seul objet 3D, rapide)
    .pointsData((window.LAND_DOTS || []).map(d => ({ lat: d[0], lng: d[1] })))
    .pointsMerge(true).pointAltitude(0.003).pointRadius(0.42).pointColor(() => 'rgba(235,235,235,0.7)').pointResolution(5)
    .arcColor(() => [ACCENT, 'rgba(255,255,255,0.05)'])
    .arcStroke(0.45).arcDashLength(0.4).arcDashGap(1).arcDashAnimateTime(reduce ? 0 : 1800)
    .arcAltitudeAutoScale(0.45)
    .ringColor(() => t => `rgba(255,255,255,${1 - t})`)
    .ringMaxRadius(5).ringPropagationSpeed(2.8).ringRepeatPeriod(0);
  // Sphère sombre, légèrement bleutée
  try { globe.renderer().setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1 : 1.5)); } catch {}
  const mat = globe.globeMaterial(); mat.color.set('#080808'); mat.emissive.set('#111111'); mat.emissiveIntensity = 0.55; mat.shininess = 0;

  const ctl = globe.controls();
  ctl.autoRotate = !reduce; ctl.autoRotateSpeed = 0.5; ctl.enableZoom = false; ctl.enablePan = false;
  globe.pointOfView({ lat: 22, lng: 12, altitude: 1.75 });

  let arcs = [], rings = [], stopped = false, paused = false;
  const MAXA = low ? 8 : 14, MAXR = low ? 4 : 8;
  function fire() {
    if (stopped || paused) return;
    const a = CITIES[rnd(CITIES.length)], b = CITIES[rnd(CITIES.length)];
    if (a === b) return;
    const kind = KINDS[rnd(KINDS.length)];
    const arc = { startLat: a[2], startLng: a[3], endLat: b[2], endLng: b[3] };
    arcs = [...arcs.slice(-MAXA), arc]; globe.arcsData(arcs);
    const r1 = { lat: b[2], lng: b[3] }, r2 = { lat: a[2], lng: a[3] };
    rings = [...rings.slice(-MAXR), r1, r2]; globe.ringsData(rings);
    setTimeout(() => { if (stopped) return; arcs = arcs.filter(x => x !== arc); globe.arcsData(arcs); rings = rings.filter(x => x !== r1 && x !== r2); globe.ringsData(rings); }, 3500);
    onEvent && onEvent({ ip: fakeIP(), from: a, to: b, kind });
  }
  const burst = () => { const n = 1 + rnd(2); for (let i = 0; i < n; i++) setTimeout(fire, i * 140); };
  const timer = setInterval(burst, reduce ? 2200 : low ? 1100 : 700);
  burst();
  const onResize = () => globe.width(w()).height(h());
  addEventListener('resize', onResize);
  return {
    stop() { stopped = true; clearInterval(timer); removeEventListener('resize', onResize); try { globe._destructor && globe._destructor(); } catch {} },
    pause(v) {
      paused = v; ctl.autoRotate = !v && !reduce;
      // hors écran : on arrête complètement le rendu 3D (c'était la principale source de lenteur)
      try { v ? globe.pauseAnimation() : globe.resumeAnimation(); } catch {}
    }
  };
}

function counter(el, target, ms = 1800) {
  const t0 = performance.now();
  const step = t => { const p = Math.min(1, (t - t0) / ms); el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('fr-FR'); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
window.CyberLanding = { startGlobe, counter, cityCount: CITIES.length };
