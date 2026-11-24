// Colour themes. Each one only swaps the palette; layout and fonts stay the same.
// [bg, bg-2, surface, surface-2, surface-3, text, text-2, muted, accent, accent-hi, accent-lo]
const THEMES = {
  rewynd: { name: 'Dark',  ar: 'داكن', mode: 'dark',  c: ['#0e1014', '#12151a', '#171a21', '#1d2129', '#262b35', '#eceef2', '#a7adb9', '#717887', '#ff5b3a', '#ff8466', '#d9442a'] },
  light:  { name: 'Light', ar: 'فاتح', mode: 'light', c: ['#efe2da', '#e9d9cf', '#f8eee8', '#f2e4dc', '#e8d3c8', '#2b1a15', '#5c4239', '#8a6f65', '#e14b2a', '#f26a49', '#c13a1e'] }, // warm: a soft peach, not white
};
// older theme names keep working
['ice','lime','grape','sand','mint','rose','mono','gold','crimson','dracula','mocha','macchiato','cappuccino','nord','tokyo','gruvbox','onedark','rosepine','monokai','solarized','midnight','emerald','sakura'].forEach((k) => Object.defineProperty(THEMES, k, { value: THEMES.rewynd, enumerable: false }));
function applyTheme(id, root = document.documentElement) {
  const t = THEMES[id] || THEMES.rewynd, c = t.c, st = root.style;
  root.dataset.mode = t.mode || 'dark';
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
