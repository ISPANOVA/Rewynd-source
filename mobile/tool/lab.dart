// Only for looking at the screens on a computer against a local server: flutter build web -t tool/lab.dart
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart' show timeDilation;
import 'package:flutter/semantics.dart';
import 'package:qumrh/core/api.dart';
import 'package:qumrh/core/app_state.dart';
import 'package:qumrh/core/edit.dart';
import 'package:qumrh/core/models.dart';
import 'package:qumrh/main.dart' as real;
import 'package:qumrh/screens/achievements.dart';
import 'package:qumrh/screens/admin.dart';
import 'package:qumrh/screens/admin_people.dart';
import 'package:qumrh/screens/admin_system.dart';
import 'package:qumrh/screens/copyright.dart';
import 'package:qumrh/screens/privacy.dart';
import 'package:qumrh/screens/auth.dart';
import 'package:qumrh/screens/compose.dart';
import 'package:qumrh/screens/create.dart';
import 'package:qumrh/screens/edit_profile.dart';
import 'package:qumrh/screens/editor.dart';
import 'package:qumrh/screens/explore.dart';
import 'package:qumrh/screens/lists.dart';
import 'package:qumrh/screens/messages.dart';
import 'package:qumrh/screens/notifications.dart';
import 'package:qumrh/screens/post_screen.dart';
import 'package:qumrh/screens/pro.dart';
import 'package:qumrh/screens/profile.dart';
import 'package:qumrh/screens/settings.dart';
import 'package:qumrh/screens/remote.dart';
import 'package:qumrh/screens/support.dart';
import 'package:qumrh/screens/update.dart';
import 'package:qumrh/ui/kit.dart';

Future<void> main() async {
  final f = Uri.base.fragment.split('~'), r = f.first; // name~5 = five times slower, to look at the motion
  if (f.length > 1) timeDilation = double.parse(f[1]);
  QumrhBinding.ensure();
  SemanticsBinding.instance.ensureSemantics();
  await real.main();
  Timer(const Duration(seconds: 3), () async {
    final feed = r.isEmpty ? <Post>[] : Post.list((await Api.get('/api/s/feed'))['posts']);
    Media m(int i, [bool tall = false]) => Media('$kBase${Uri.parse(feed[i].video).path}', 8000, tall ? 540 : 960, tall ? 960 : 540, 900000, true);
    final Widget? w = switch (r) {
      'reel' => ReelsScreen(posts: feed),
      'reeltall' => ReelsScreen(posts: feed, start: feed.indexWhere((p) => p.tall)),
      'signin' => const SignInScreen(),
      'user' => const ProfileScreen(handle: 'omar_hawk'),
      'private' => const ProfileScreen(handle: 'maxpower'),
      'ach' => AchievementsScreen(user: User(Map<String, dynamic>.from((await Api.get('/api/s/u/samir'))['user'] as Map)), mine: true),
      'privacy' => const ProfilePrivacy(),
      'remote' => const RemoteScreen(),
      'password' => const PasswordScreen(),
      'kinds' => const NoticeKinds(),
      'update' => const UpdateScreen(),
      'recovery' => () { unawaited(recoverySheet('K7QM-2XWP-9RTD')); return null; }(),
      'copy' => const CopyrightScreen(),
      'copyform' => const CopyrightForm(),
      'admin' => const AdminScreen(),
      'adview' => const AdminOverview(),
      'adtk' => const AdminTickets(),
      'adrep' => const AdminReports(),
      'adver' => const AdminVerify(),
      'adclips' => const AdminClips(),
      'adbans' => const AdminBans(),
      'adusers' => const AdminUsers(),
      'adperm' => const PermsScreen(),
      'adpro' => const AdminPro(),
      'adcodes' => const NewCodes(),
      'adlv' => const AdminLevels(),
      'adbadge' => BadgesScreen(feed.first.user),
      'adedit' => EditUser(feed.first.user),
      'adcom' => const AdminCommunity(),
      'adlog' => const AdminLog(),
      'adcrash' => const AdminCrashes(),
      'adup' => const AdminUpdates(),
      'adlinks' => const AdminLinks(),
      'adcan' => const CannedScreen(),
      'edit' => const EditProfileScreen(),
      'dms' => const MessagesScreen(),
      'chat' => ChatScreen(user: feed.first.user),
      'notes' => const NotificationsScreen(),
      'search' => const SearchScreen(),
      'game' => GameScreen(name: feed.first.game),
      'tag' => const TagScreen(tag: 'ace'),
      'settings' => const SettingsScreen(),
      'invite' => const InviteScreen(),
      'pro' => const ProScreen(),
      'support' => const SupportScreen(),
      'ticket' => TicketScreen(id: '${jList((await Api.get('/api/s/tickets'))['tickets']).first['id']}'),
      'blocks' => const BlocksScreen(),
      'editor' || 'editor2' => EditorScreen(
          project: Project()
            ..parts = [Part(m(0), from: 800, to: 5200), Part(m(1), speed: 1.5), Part(m(2), from: 3000)]
            ..shape = r == 'editor2' ? 'fit' : 'orig'
            ..labels = [Label('شوف اللي حصل 😱', y: .8), Label('ACE', y: .25, style: 2, color: 0xFFFFC93C)]),
      'compose' => ComposeScreen(project: Project()..parts = [Part(m(0))], title: 'لقطة العمر #clutch'),
      _ => null
    };
    if (w != null) unawaited(push<void>(w));
    if (r == 'comments') unawaited(push<void>(ReelsScreen(posts: feed, openComments: true)));
    if (r == 'commentstall') unawaited(push<void>(ReelsScreen(posts: feed, start: feed.indexWhere((p) => p.tall), openComments: true)));
    if (r == 'create') unawaited(createStart());
    if (r == 'lang') app.set('lang', 'en');
  });
}
