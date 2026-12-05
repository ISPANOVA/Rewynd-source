// Colour themes. Each one only swaps the palette; layout and fonts stay the same.
// [bg, bg-2, surface, surface-2, surface-3, text, text-2, muted, accent, accent-hi, accent-lo]
const THEMES = {
  rewynd: { name: 'Dark',  ar: 'داكن', mode: 'dark',  c: ['#232428', '#2b2d31', '#313338', '#383a40', '#404249', '#f2f3f5', '#d9dadc', '#9a9ca3', '#ffc93c', '#ffd86b', '#e6ad1f'] }, // gray, silver and yellow
  light:  { name: 'Light', ar: 'فاتح', mode: 'light', c: ['#d9dadc', '#cfd0d3', '#eeeff1', '#e4e5e8', '#c6c8cc', '#2b2d31', '#45474d', '#6b6e76', '#f5b81c', '#ffc93c', '#c99410'] }, // silver, gray text, yellow (a little deeper so it reads on silver)
  oled:   { name: 'OLED',  ar: 'أسود OLED', mode: 'dark', c: ['#000000', '#050506', '#0b0b0d', '#121215', '#1b1b20', '#f2f3f5', '#d0d1d4', '#8d8f96', '#ffc93c', '#ffd86b', '#e6ad1f'] }, // true black: pixels switched off on OLED screens
};
// older theme names keep working
['ice','lime','grape','sand','mint','rose','mono','gold','crimson','dracula','mocha','macchiato','cappuccino','nord','tokyo','gruvbox','onedark','rosepine','monokai','solarized','midnight','emerald','sakura'].forEach((k) => Object.defineProperty(THEMES, k, { value: THEMES.rewynd, enumerable: false }));
function applyTheme(id, root = document.documentElement) {
  const t = THEMES[id] || THEMES.rewynd, c = t.c, st = root.style;
  root.dataset.mode = t.mode || 'dark'; root.dataset.theme = THEMES[id] ? id : 'rewynd';
  ['--bg', '--bg-2', '--surface', '--surface-2', '--surface-3', '--text', '--text-2', '--muted', '--gold', '--gold-hi', '--gold-lo'].forEach((k, i) => st.setProperty(k, c[i]));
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
