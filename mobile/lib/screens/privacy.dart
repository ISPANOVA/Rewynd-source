import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/app_state.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';

Future<bool> saveMe(J what, {String? ok}) => attempt(() async => app.setMe(Map<String, dynamic>.from((await Api.patch('/api/s/me', what))['me'] as Map)), ok: ok);

/// What other people see on my profile. I always see everything myself.
class ProfilePrivacy extends StatefulWidget {
  const ProfilePrivacy({super.key});
  @override
  State<ProfilePrivacy> createState() => _ProfilePrivacyState();
}

class _ProfilePrivacyState extends State<ProfilePrivacy> {
  String _busy = '';

  Future<void> _set(String key, bool v) async {
    if (_busy.isNotEmpty) return;
    setState(() => _busy = key);
    await saveMe({key: v});
    if (mounted) setState(() => _busy = '');
  }

  Widget _sw(IconData i, String t, String sub, String key) {
    final on = app.me?.j[key] == true, show = _busy == key ? !on : on;
    return Tile(i, t, sub: sub, trailing: Switch(value: show, onChanged: (v) => _set(key, v)), onTap: () => _set(key, !on));
  }

  Future<void> _label() async {
    final me = app.me!, t = await askText(L('الكلمة التي تظهر بدل العدد', 'The words shown instead of the number'), initial: me.followersLabel, max: 16, yes: L('حفظ', 'Save'));
    if (t != null) await saveMe({'hideFollowers': false, 'followersLabel': t}, ok: L('تم الحفظ', 'Saved'));
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
      listenable: app,
      builder: (context, _) {
        final me = app.me;
        if (me == null) return const Scaffold(body: Rewinding());
        final how = me.j['hideFollowers'] == true ? 'hide' : me.followersLabel.isNotEmpty ? 'label' : 'real';
        return Scaffold(
            appBar: AppBar(title: Text(L('ما يظهر في ملفي', 'What my profile shows'))),
            body: ListView(padding: const EdgeInsets.only(bottom: 40), children: [
              Padding(padding: const EdgeInsets.fromLTRB(20, 6, 20, 12), child: Text(L('ما تخفيه هنا يختفي عن الجميع في الهاتف والكمبيوتر والموقع، وتبقى أنت وحدك تراه.', 'What you hide here is hidden from everyone on the phone, the PC and the site. Only you still see it.'), style: ts(13.5, c: C.text2, h: 1.6))),
              Group([
                _sw(Icons.person_search_rounded, L('إخفاء من أتابعهم', 'Hide who I follow'), L('لا تظهر القائمة ولا العدد', 'Neither the list nor the number shows'), 'hideFollowing'),
                _sw(Icons.repeat_rounded, L('إخفاء إعادات النشر', 'Hide my reposts'), L('لا يرى الآخرون ما أعدت نشره', 'Others don’t see what you reposted'), 'hideReposts'),
                _sw(Icons.emoji_events_rounded, L('إخفاء إنجازاتي', 'Hide my achievements'), L('الميداليات والتروفيات وما اخترته أعلى ملفك', 'Medals, trophies and what you picked for the top'), 'hideAch'),
              ]),
              if (me.owner)
                Group(title: L('متابعوك (لك وحدك)', 'Your followers (only you have this)'), [
                  for (final o in [
                    ('real', L('يظهر العدد الحقيقي', 'Show the real number'), L('ويستطيع الجميع فتح القائمة', 'And anyone can open the list')),
                    ('hide', L('إخفاء العدد والقائمة', 'Hide the number and the list'), null),
                    ('label', L('كلمة بدل العدد', 'Words instead of the number'), me.followersLabel.isEmpty ? L('والقائمة مخفية', 'And the list is hidden') : L('«${me.followersLabel}»، والقائمة مخفية', '“${me.followersLabel}”, and the list is hidden')),
                  ])
                    Tile(how == o.$1 ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded, o.$2,
                        sub: o.$3,
                        trailing: o.$1 == 'label' ? const Icon(Icons.edit_rounded, size: 18, color: C.mute) : const SizedBox.shrink(),
                        onTap: () => o.$1 == 'label' ? _label() : saveMe({'hideFollowers': o.$1 == 'hide', if (o.$1 == 'real') 'followersLabel': ''}, ok: L('تم الحفظ', 'Saved'))),
                ]),
            ]));
      });
}
