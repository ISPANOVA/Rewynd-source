// A small e-mail reader for support@qumrh.com: who sent it, the subject, its ids and the text the person wrote.
// No outside packages: headers (with =?utf-8?B?…?= words), multipart parts, base64 / quoted-printable, and the
// usual charsets. HTML-only mails are turned into plain text. Older quoted replies are cut off.

const latin1 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
const bytes = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
function decodeAs(u8, charset) {
  const cs = String(charset || 'utf-8').toLowerCase().replace(/^(us-ascii|ascii)$/, 'utf-8');
  try { return new TextDecoder(cs).decode(u8); } catch { return new TextDecoder('utf-8').decode(u8); }
}
function b64(s) { try { return bytes(atob(String(s).replace(/[^A-Za-z0-9+/=]/g, ''))); } catch { return new Uint8Array(0); } }
function qp(s, header) {
  if (header) s = s.replace(/_/g, ' ');
  s = s.replace(/=\r?\n/g, '');
  return bytes(s.replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));
}
// =?charset?B|Q?text?= words inside a header
export function words(v) {
  v = String(v || '');
  if (/[\x80-\xff]/.test(v)) { try { v = new TextDecoder('utf-8', { fatal: true }).decode(bytes(v)); } catch {} } // raw UTF-8 headers (allowed by newer mail apps)
  return v.replace(/\?=\s+=\?/g, '?==?').replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_, cs, enc, t) => decodeAs(enc.toUpperCase() === 'B' ? b64(t) : qp(t, true), cs));
}
function headers(block) {
  const h = {};
  for (const line of block.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const i = line.indexOf(':'); if (i < 1) continue;
    const k = line.slice(0, i).trim().toLowerCase(); if (!(k in h)) h[k] = line.slice(i + 1).trim();
  }
  return h;
}
const param = (v, name) => { const m = new RegExp(`${name}\\s*=\\s*("([^"]*)"|[^;\\s]+)`, 'i').exec(v || ''); return m ? (m[2] !== undefined ? m[2] : m[1]) : ''; };
function split(raw) { const m = /\r?\n\r?\n/.exec(raw); return m ? [raw.slice(0, m.index), raw.slice(m.index + m[0].length)] : [raw, '']; }
function bodyText(h, body) {
  const enc = String(h['content-transfer-encoding'] || '').toLowerCase();
  const u8 = enc === 'base64' ? b64(body) : enc === 'quoted-printable' ? qp(body) : bytes(body);
  return decodeAs(u8, param(h['content-type'], 'charset'));
}
function htmlToText(s) {
  return String(s).replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d|blockquote)>/gi, '\n')
    .replace(/<blockquote[\s\S]*$/i, '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}
// the readable text of a part (text/plain first, then text/html), walking into multipart parts
function walk(h, body, depth = 0) {
  const ct = String(h['content-type'] || 'text/plain').toLowerCase();
  if (ct.startsWith('multipart/') && depth < 6) {
    const bd = param(h['content-type'], 'boundary'); if (!bd) return { plain: '', html: '' };
    const parts = body.split('--' + bd).slice(1).filter((p) => !p.startsWith('--'));
    let plain = '', html = '';
    for (const p of parts) {
      const [hb, b] = split(p.replace(/^\r?\n/, ''));
      const ph = headers(hb);
      if (/attachment/i.test(ph['content-disposition'] || '')) continue;
      const r = walk(ph, b, depth + 1);
      if (!plain && r.plain) plain = r.plain;
      if (!html && r.html) html = r.html;
    }
    return { plain, html };
  }
  if (ct.startsWith('text/html')) return { plain: '', html: bodyText(h, body) };
  if (ct.startsWith('text/') || !h['content-type']) return { plain: bodyText(h, body), html: '' };
  return { plain: '', html: '' };
}
// cut what the mail app quoted from earlier messages
export function stripQuoted(t) {
  const lines = String(t || '').replace(/\r/g, '').split('\n'); const out = [];
  for (const l of lines) {
    if (/^\s*>/.test(l)) break;
    if (/^\s*(On .{4,200} wrote:|في .{4,200} كتب:|-{2,}\s*Original Message\s*-{2,}|_{8,}|From:\s.+@.+|من:\s.+@.+)\s*$/i.test(l)) break;
    out.push(l);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
export function parseMail(u8) {
  const raw = latin1(u8);
  const [hb, body] = split(raw);
  const h = headers(hb);
  const from = words(h.from || '');
  const fm = /<([^>]+)>/.exec(from);
  const addr = (fm ? fm[1] : (/[^\s<>"]+@[^\s<>"]+/.exec(from) || [''])[0]).trim().toLowerCase();
  const name = (fm ? from.slice(0, fm.index) : '').replace(/["']/g, '').trim();
  const r = walk(h, body);
  const text = r.plain || htmlToText(r.html);
  return {
    from: { addr, name }, subject: words(h.subject || '').replace(/\s+/g, ' ').trim(), msgid: (h['message-id'] || '').trim(),
    inReplyTo: (h['in-reply-to'] || '').trim(), refs: (h.references || '').trim(), auto: /auto-(replied|generated)/i.test(h['auto-submitted'] || '') || /bulk|junk|list/i.test(h.precedence || ''),
    text: text.replace(/ /g, ' '),
  };
}
// a mail written by Qumrh support: plain text, plus the designed HTML when given (UTF-8, base64 bodies, encoded subject)
const b64u = (s) => btoa(latin1(new TextEncoder().encode(s))).replace(/.{76}/g, '$&\r\n');
export function buildMail({ from, to, subject, text, html, inReplyTo, refs, auto }) {
  const enc = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${btoa(latin1(new TextEncoder().encode(s)))}?=`);
  const id = `<${crypto.randomUUID()}@qumrh.com>`;
  const head = [`From: ${enc('Qumrh Support')} <${from}>`, `To: ${to}`, `Reply-To: ${from}`, `Subject: ${enc(subject)}`, `Message-ID: ${id}`, `Date: ${new Date().toUTCString()}`,
    ...(inReplyTo ? [`In-Reply-To: ${inReplyTo}`, `References: ${[refs, inReplyTo].filter(Boolean).join(' ')}`] : []),
    ...(auto ? ['Auto-Submitted: auto-replied'] : []), 'MIME-Version: 1.0'];
  let body;
  if (html) {
    const bd = 'qumrh-' + crypto.randomUUID().replace(/-/g, '');
    body = [`Content-Type: multipart/alternative; boundary="${bd}"`, '', `--${bd}`, 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64u(text),
      `--${bd}`, 'Content-Type: text/html; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64u(html), `--${bd}--`, ''];
  } else body = ['Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', '', b64u(text), ''];
  return { raw: [...head, ...body].join('\r\n'), id };
}
