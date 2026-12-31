// Colour themes. Each one only swaps the palette; layout and fonts stay the same.
// [bg, bg-2, surface, surface-2, surface-3, text, text-2, muted, accent, accent-hi, accent-lo]
const THEMES = {
  // 1.4.4: two looks only — Dark (true black, the old OLED look) and Light; the old gray dark became the black one
  rewynd: { name: 'Dark',  ar: 'داكن', mode: 'dark',  c: ['#0b0b0d', '#0f0f12', '#131317', '#1b1b20', '#28282f', '#f5f5f7', '#bdbec5', '#8b8d96', '#ffc93c', '#ffd86b', '#e6ad1f'], base: '#030304' }, // 1.5.2: the pages lie on true black as one sheet
  light:  { name: 'Light', ar: 'فاتح', mode: 'light', c: ['#e6e7ea', '#dcdee1', '#f4f5f7', '#eaebee', '#cdd0d5', '#26282c', '#43454b', '#53565d', '#f5b81c', '#ffc93c', '#c99410'], base: '#cdcfd3' }, // silver, gray text, yellow (a little deeper so it reads on silver)
};
// older theme names keep working
['oled','ice','lime','grape','sand','mint','rose','mono','gold','crimson','dracula','mocha','macchiato','cappuccino','nord','tokyo','gruvbox','onedark','rosepine','monokai','solarized','midnight','emerald','sakura'].forEach((k) => Object.defineProperty(THEMES, k, { value: THEMES.rewynd, enumerable: false }));
function applyTheme(id, root = document.documentElement) {
  const t = THEMES[id] || THEMES.rewynd, c = t.c, st = root.style;
  root.dataset.mode = t.mode || 'dark'; root.dataset.theme = THEMES[id] ? id : 'rewynd';
  ['--bg', '--bg-2', '--surface', '--surface-2', '--surface-3', '--text', '--text-2', '--muted', '--gold', '--gold-hi', '--gold-lo'].forEach((k, i) => st.setProperty(k, c[i]));
  st.setProperty('--base', t.base);
  st.setProperty('--gold-grad', c[8]); // flat accent, no gradients
  const hex = c[8].replace('#', ''), r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  st.setProperty('--line-gold', `rgba(${r},${g},${b},.4)`); st.setProperty('--accent-rgb', `${r},${g},${b}`);
}

// interface motion: 'on' (default) keeps the animations even when Windows has its own animations turned off,
// 'auto' follows Windows, 'off' turns them off
function applyMotion(m) {
  const off = m === 'off' || (m === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  document.documentElement.classList.toggle('rm', off);
}
