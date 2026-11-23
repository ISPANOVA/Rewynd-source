// Bad-word filter for comments and clip titles (Arabic + English).
// Works on whole words after normalising: Arabic letter forms, tashkeel, tatweel, repeated letters, l33t speak.
// A matching word is replaced with dots, the rest of the text stays as written.

const AR = [
  'كس', 'كسم', 'كسمك', 'كسمكم', 'كسختك', 'كسمها', 'كسامك', 'كساختك', 'خول', 'خولات', 'متناك', 'متناكه', 'متناكين', 'منيوك', 'منيوكه', 'منايك',
  'شرموط', 'شرموطه', 'شراميط', 'عرص', 'معرص', 'عرصه', 'معرصين', 'زب', 'زبي', 'زبر', 'زبرك', 'ازبار', 'طيز', 'طيزك', 'طيزه', 'احا', 'اححا',
  'لبوه', 'قحبه', 'قحاب', 'نيك', 'نيكه', 'ينيك', 'انيك', 'نايك', 'تتناك', 'اتناك', 'وسخه', 'الوسخه', 'متخلف', 'ديوث', 'ديوس', 'منيك', 'مخنث',
  'زاني', 'زانيه', 'عاهره', 'عاهرات', 'لوطي', 'بضان', 'بيضان', 'شخاخ', 'خرا', 'خره', 
];
const EN = [
  'fuck', 'fucker', 'fucking', 'fuckin', 'fucked', 'motherfucker', 'mf', 'stfu', 'shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'asshole',
  'bastard', 'dick', 'dickhead', 'pussy', 'cunt', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'fag', 'retard', 'retarded', 'cock', 'cocksucker',
  'fck', 'fuk', 'fuq', 'fking', 'sht', 'btch', 'biatch', 'wanker', 'twat', 'prick', 'douche', 'douchebag', 'kys', 'porn', 'rape', 'rapist',
];

const AR_NORM = (s) => s
  .replace(/[ً-ٰٟـ]/g, '')           // tashkeel + tatweel
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
const squash = (s) => s.replace(/(.)\1+/g, '$1');         // fuuuuck -> fuck, احاااا -> احا
const norm = (w) => squash(AR_NORM(w.toLowerCase()).replace(/[0-9@$!]/g, (c) => LEET[c] || c).replace(/[^\p{L}]/gu, ''));

const BAD = new Set([...AR, ...EN].map(norm));
// short Arabic prefixes stuck to a word: و / ف / يا / ال / بال / وال
const PREFIX = /^(وال|بال|فال|يا|ال|و|ف|ب)/;

export function isBad(word) {
  const n = norm(word); if (!n) return false;
  if (BAD.has(n)) return true;
  const p = n.replace(PREFIX, ''); return p !== n && p.length > 1 && BAD.has(p);
}
/** Returns the text with bad words replaced by dots, and how many were found. */
export function clean(text) {
  let hits = 0;
  const out = String(text || '').replace(/[\p{L}\p{N}@$!*]+/gu, (w) => { if (isBad(w)) { hits++; return '•'.repeat(Math.min(6, Math.max(3, [...w].length))); } return w; });
  return { text: out, hits };
}
