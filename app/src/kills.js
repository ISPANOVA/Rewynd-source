// Kills → clips, by themselves:
//  • Counter-Strike 2: the game's own "Game State Integration" — a small file in its cfg folder makes CS2 tell this PC
//    (127.0.0.1 only) its live state; a rise in the player's own kills is a kill.
//  • League of Legends: the game's own live data on this PC (https://127.0.0.1:2999, only while a match runs) — a
//    ChampionKill whose killer is the player is a kill; Multikill / Ace say how big it was.
// Nothing leaves the PC. Emits 'kill' { game, n, big } for each kill (or several at once) and 'log' lines.
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { EventEmitter } = require('events');
const PORT = 51487;

class Kills extends EventEmitter {
  constructor() { super(); this.on('error', () => {}); this.cs = { kills: null, sid: '', map: '' }; this.lol = { last: -1, me: '', game: 0 }; this.server = null; this.timer = null; this.on_ = false; }

  // ---------- Counter-Strike 2 ----------
  /** Put the integration file in CS2's cfg folder (once; CS2 reads it when it starts). */
  installCs2(lib, token) {
    const cs = (lib || []).find((g) => String(g.appid) === '730');
    if (!cs) return false;
    const dir = path.join(cs.dir, 'game', 'csgo', 'cfg');
    if (!fs.existsSync(dir)) return false;
    const f = path.join(dir, 'gamestate_integration_qumrh.cfg');
    const body = `"Qumrh"\r\n{\r\n  "uri" "http://127.0.0.1:${PORT}/cs2"\r\n  "timeout" "1.0"\r\n  "buffer" "0.0"\r\n  "throttle" "0.2"\r\n  "heartbeat" "30.0"\r\n  "auth"\r\n  {\r\n    "token" "${token}"\r\n  }\r\n  "data"\r\n  {\r\n    "provider" "1"\r\n    "map" "1"\r\n    "round" "1"\r\n    "player_id" "1"\r\n    "player_state" "1"\r\n    "player_match_stats" "1"\r\n  }\r\n}\r\n`;
    try { if (fs.readFileSync(f, 'utf8') === body) return true; } catch {}
    try { fs.writeFileSync(f, body); this.emit('log', `kills: CS2 integration file written (${f})`); return true; } catch (e) { this.emit('log', `kills: CS2 cfg not written: ${e.message}`); return false; }
  }
  /** One state from CS2 → kills (only the player's own, never someone being watched). */
  cs2(j, token) {
    if (!j || !j.provider || (token && (!j.auth || j.auth.token !== token))) return;
    const pl = j.player || {}, me = String(j.provider.steamid || ''), map = j.map ? `${j.map.name}|${j.map.mode}` : '';
    if (map !== this.cs.map) { this.cs.map = map; this.cs.kills = null; } // another match: count from here
    if (!pl.steamid || String(pl.steamid) !== me || !pl.match_stats) return; // dead and watching someone else, or in the menu
    const k = Number(pl.match_stats.kills) || 0;
    if (this.cs.kills === null || k < this.cs.kills) { this.cs.kills = k; return; }
    const d = k - this.cs.kills; this.cs.kills = k;
    if (d <= 0 || d > 5) return;
    const rk = Number(pl.state && pl.state.round_kills) || 0;
    const warm = j.map && (j.map.phase === 'warmup' || /deathmatch/i.test(j.map.mode || ''));
    this.emit('kill', { game: 'Counter-Strike 2', n: d, big: rk >= 5 ? 'ace' : rk >= 3 ? 'multi' : '', quiet: !!warm });
  }

  // ---------- League of Legends ----------
  lolGet(p) {
    return new Promise((res) => {
      const r = https.get({ host: '127.0.0.1', port: 2999, path: p, rejectUnauthorized: false, timeout: 1500 }, (s) => { let b = ''; s.on('data', (d) => (b += d)); s.on('end', () => { try { res(JSON.parse(b)); } catch { res(null); } }); });
      r.on('error', () => res(null)); r.on('timeout', () => { r.destroy(); res(null); });
    });
  }
  async lolTick() {
    const ev = await this.lolGet('/liveclientdata/eventdata');
    if (!ev || !Array.isArray(ev.Events)) { if (this.lol.game) { this.lol = { last: -1, me: '', game: 0 }; this.emit('log', 'kills: LoL match over'); } return false; }
    if (!this.lol.me) { const n = await this.lolGet('/liveclientdata/activeplayername'); if (typeof n !== 'string' || !n) return true; this.lol.me = n; }
    const all = ev.Events, maxId = all.reduce((m, e) => Math.max(m, Number(e.EventID) || 0), -1);
    if (!this.lol.game) { this.lol.game = Date.now(); this.lol.last = maxId; this.emit('log', 'kills: LoL match found'); return true; } // what happened before this PC looked is not news
    const mine = (who) => { const a = String(who || ''), b = this.lol.me; return !!a && (a === b || a.split('#')[0] === b.split('#')[0]); };
    let n = 0, big = '';
    for (const e of all) {
      if ((Number(e.EventID) || 0) <= this.lol.last) continue;
      if (e.EventName === 'ChampionKill' && mine(e.KillerName)) n++;
      else if (e.EventName === 'Multikill' && mine(e.KillerName)) big = Number(e.KillStreak) >= 4 ? 'ace' : 'multi';
      else if (e.EventName === 'Ace' && mine(e.Acer)) big = 'ace';
    }
    this.lol.last = Math.max(this.lol.last, maxId);
    if (n) this.emit('kill', { game: 'League of Legends', n, big });
    return true;
  }

  // ---------- on / off ----------
  start({ lib, token } = {}) {
    if (this.on_) return; this.on_ = true;
    this.token = token || crypto.randomBytes(12).toString('hex');
    try { this.installCs2(lib, this.token); } catch {}
    this.server = http.createServer((req, res) => {
      if (req.method !== 'POST' || req.url !== '/cs2') { res.writeHead(404); return res.end(); }
      let b = ''; req.on('data', (d) => { b += d; if (b.length > 2e6) req.destroy(); });
      req.on('end', () => { res.writeHead(200); res.end(); try { this.cs2(JSON.parse(b), this.token); } catch {} });
    });
    this.server.on('error', (e) => this.emit('log', `kills: CS2 listener: ${e.message}`));
    this.server.listen(PORT, '127.0.0.1');
    // League: looked at often while a match runs, rarely otherwise (a refused connection costs nothing)
    const loop = async () => { if (!this.on_) return; const live = await this.lolTick().catch(() => false); this.timer = setTimeout(loop, live ? 1500 : 5000); };
    loop();
  }
  stop() { this.on_ = false; clearTimeout(this.timer); if (this.server) { try { this.server.close(); } catch {} this.server = null; } }
}
module.exports = new Kills();
module.exports.Kills = Kills;
module.exports.PORT = PORT;
