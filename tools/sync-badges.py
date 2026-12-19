"""Build cloud/public/qb.js (the website's badges) from the app's own code, so the level badge, Pro mark,
trophy lenses and achievement medals look the same in the app and on qumrh.com. Run after changing them in the app."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
cm = (root / 'app/renderer/community.js').read_text(encoding='utf-8')
ach = (root / 'app/renderer/ach.js').read_text(encoding='utf-8')
pro = (root / 'app/renderer/pro.js').read_text(encoding='utf-8')
def block(src, start, end, incl_end=True):
    a = src.index(start); b = src.index(end, a)
    return src[a:b + (len(end) if incl_end else 0)]
def fn(src, head):  # a top-level function: from its first line to the first line that is just "}"
    a = src.index(head); b = src.index('\n}\n', a)
    return src[a:b + 3]
parts = [
    '/* Qumrh badges for qumrh.com — made by tools/sync-badges.py from the app (do not edit here) */',
    block(cm, '// 1.3.11 the level badge', 'let LVN = 0;'),
    fn(cm, 'function lvBadge('),
    block(cm, 'const TROPHY = {', '};'),
    'let TRN = 0;', fn(cm, 'function trophyIcon('),
    block(cm, 'const PRO_TIERS = ', ';'), block(cm, 'const proMonths = ', ';\n', False) + ';',
    block(cm, 'const proTierOf = ', ';\n', False) + ';',
    block(cm, 'const PRO_COL = {', '};'), block(cm, 'const proLogo = ', '; };'),
    'let PQN = 0;', fn(cm, 'function proMark('),
    block(pro, 'const TIER_N = ', '};'),
    block(ach, 'const ACH_TIER = ', '};'), block(ach, 'const ACH_META = {', '\n};'), block(ach, 'const GLYPH = {', '\n};'),
    block(ach, 'const achIsSeason = ', ';\n', False) + ';', block(ach, 'const achSeasonN = ', ';\n', False) + ';',
    block(ach, 'const ACH_TIERS = ', '};'), block(ach, 'const achTier = ', ';\n', False) + ';',
    'let AGN = 0;', fn(ach, 'function achMedal('),
]
out = '\n'.join(parts) + '\n'
(root / 'cloud/public/qb.js').write_text(out, encoding='utf-8')
print(len(out), 'bytes')
