import 'package:flutter/foundation.dart';

import 'api.dart';

int _i(Object? v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
String _s(Object? v) => v == null ? '' : '$v';
bool _b(Object? v) => v == true || v == 1;
J _m(Object? v) => v is Map ? Map<String, dynamic>.from(v) : <String, dynamic>{};
List<J> jList(Object? v) => v is List ? [for (final x in v) _m(x)] : [];

class User {
  User(this.j);
  final J j;
  String get id => _s(j['id']);
  String get handle => _s(j['handle']);
  String get name => _s(j['name']).isEmpty ? handle : _s(j['name']);
  String get bio => _s(j['bio']);
  String get avatar => _s(j['avatar']);
  String get banner => _s(j['banner']);
  String get accent => _s(j['accent']);
  int get created => _i(j['created']);
  bool get verified => _b(j['verified']);
  String get role => _s(j['role']);
  String get frame => _s(j['frame']);
  int get lv => _i(j['lv']);
  String get nfx => _s(j['nfx']);
  bool get pro => _b(j['pro']);
  int get proSince => _i(j['proSince']);
  J get links => _m(j['links']);
  J get gids => _m(j['gids']);
  String get pinned => _s(j['pinned']);

  /// 'cover': the top of the profile is always the cover picture; '' = the pinned clip when there is one.
  String get hero => _s(j['hero']);

  /// The games this player posts from the most: name, n, cover, thumb.
  List<J> get games => jList(j['games']);
  bool get isMe => _b(j['isMe']);
  bool get private => _b(j['private']);
  bool get locked => _b(j['locked']);
  bool get muted => _b(j['mutedByMe']);
  bool get blocked => _b(j['blockedByMe']);
  bool get followed => _b(j['followed']);
  set followed(bool v) => j['followed'] = v;
  bool get requested => _b(j['requested']);
  set requested(bool v) => j['requested'] = v;
  int? get followers => j['followers'] == null ? null : _i(j['followers']);
  String get followersLabel => _s(j['followersLabel']);
  int get following => _i(j['following']);
  bool get hidesFollowing => j.containsKey('following') && j['following'] == null;
  bool get hidesReposts => _b(j['hideReposts']);
  bool get hidesAch => _b(j['hideAch']);
  int get likes => _i(j['likes']);
  int get views => _i(j['views']);
  int get posts => _i(j['posts']);
  J get level => _m(j['level']);
  J get ach => _m(j['ach']);
  J get trophies => _m(j['trophies']);

  static const tiers = [('rec', 0), ('clip', 2), ('replay', 4), ('spotlight', 8), ('montage', 12), ('director', 18), ('legend', 30), ('timeless', 48)];

  /// The step of the Pro mark: it follows the time on Pro.
  String get proTier {
    final t = _s(j['proTier']);
    if (tiers.any((x) => x.$1 == t)) return t;
    final m = proSince > 0 ? (DateTime.now().millisecondsSinceEpoch - proSince) / (30.44 * 864e5) : 0;
    return tiers.lastWhere((x) => m >= x.$2, orElse: () => tiers.first).$1;
  }
}

class Me extends User {
  Me(super.j);
  J get proInfo => _m(j['proInfo']);
  bool get proOn => _b(proInfo['active']);
  int get requests => _i(j['requests']);
  List<String> get framesOpen => [for (final x in (j['framesOpen'] as List? ?? [])) '$x'];
  List<J> get identities => jList(j['identities']);
  bool get longClips => (j['perms'] as List? ?? []).contains('long_clips');
  int get handleChanged => _i(j['handleChanged']);
  bool get owner => _b(j['owner']);

  /// The e-mail still has to be confirmed (or Google, Discord or Apple linked).
  bool get needsActivation => _b(j['activate']);

  /// Has a page of the control panel to open; the server checks every request too.
  bool get staff => owner || _s(j['staff']).isNotEmpty;
  bool can(String k) => owner || (j['perms'] as List? ?? []).contains(k);
}

/// One clip. The same clip is one object everywhere, so a like in the reels shows in the list too.
class Post extends ChangeNotifier {
  Post._(this.id);
  static final Map<String, Post> _all = {};
  static void clear() => _all.clear();

  factory Post.of(Object? o) {
    final j = _m(o), id = _s(j['id']);
    final p = _all.putIfAbsent(id, () => Post._(id));
    p._fill(j);
    return p;
  }
  static List<Post> list(Object? v) => [for (final x in jList(v)) Post.of(x)];

  final String id;
  late String title, game, video, thumb, vis;
  late int w, h, dur, views, likes, comments, created, replies, savedAt;
  int reposts = 0;
  bool reposted = false, viewed = false;
  late bool liked, saved;
  late Map<String, int> rx;
  List<String> myRx = [];
  late User user;
  String replyId = '', replyHandle = '';
  String repostBody = '';

  void _fill(J j) {
    title = _s(j['title']);
    game = _s(j['game']);
    video = _s(j['video']);
    thumb = _s(j['thumb']);
    vis = _s(j['vis']);
    w = _i(j['w']);
    h = _i(j['h']);
    dur = _i(j['dur']);
    views = _i(j['views']);
    likes = _i(j['likes']);
    comments = _i(j['comments']);
    created = _i(j['created']);
    replies = _i(j['replies']);
    savedAt = _i(j['savedAt']);
    liked = _b(j['liked']);
    saved = _b(j['saved']);
    rx = {for (final e in _m(j['rx']).entries) e.key: _i(e.value)};
    if (j['myRx'] is List) myRx = [for (final x in j['myRx'] as List) '$x'];
    if (j['reposts'] != null) reposts = _i(j['reposts']);
    if (j['reposted'] != null) reposted = _b(j['reposted']);
    final r = _m(j['replyTo']);
    replyId = _s(r['id']);
    replyHandle = _s(r['handle']);
    if (j['repost'] != null) repostBody = _s(_m(j['repost'])['body']);
    user = User(_m(j['user']));
  }

  double get ratio => (w > 0 && h > 0) ? w / h : 16 / 9;
  bool get tall => ratio < 0.9;
  String get link => '$kBase/p/$id';
  void touch() => notifyListeners();

  Future<void> like([bool? on]) async {
    final want = on ?? !liked;
    if (want == liked) return;
    liked = want;
    likes = (likes + (want ? 1 : -1)).clamp(0, 1 << 31);
    touch();
    try {
      final r = want ? await Api.post('/api/s/posts/$id/like') : await Api.del('/api/s/posts/$id/like');
      likes = _i(r['likes']);
      touch();
    } catch (_) {
      liked = !want;
      likes = (likes + (want ? -1 : 1)).clamp(0, 1 << 31);
      touch();
      rethrow;
    }
  }

  Future<void> save() async {
    saved = !saved;
    touch();
    try {
      saved ? await Api.post('/api/s/posts/$id/save') : await Api.del('/api/s/posts/$id/save');
    } catch (_) {
      saved = !saved;
      touch();
      rethrow;
    }
  }

  Future<void> react(String e) async {
    final r = await Api.post('/api/s/posts/$id/react', {'e': e});
    rx = {for (final x in _m(r['rx']).entries) x.key: _i(x.value)};
    myRx = [for (final x in r['myRx'] as List? ?? []) '$x'];
    touch();
  }

  Future<void> view() async {
    if (viewed) return;
    viewed = true;
    try {
      final r = await Api.post('/api/s/posts/$id/view');
      if (r['counted'] == true) {
        views++;
        touch();
      }
    } catch (_) {}
  }
}

class Comment {
  Comment(J j)
      : id = _s(j['id']),
        body = _s(j['body']),
        created = _i(j['created']),
        replyTo = _s(j['replyTo']),
        mine = _b(j['mine']),
        canDelete = _b(j['canDelete']),
        pinned = _b(j['pinned']),
        user = User(_m(j['user']));
  final String id, body, replyTo;
  final int created;
  final bool mine, canDelete;
  bool pinned;
  final User user;
}

class Note {
  Note(J j)
      : id = _s(j['id']),
        kind = _s(j['kind']),
        post = _s(j['post']),
        body = _s(j['body']),
        thumb = _s(j['thumb']),
        title = _s(j['title']),
        created = _i(j['created']),
        seen = _b(j['seen']),
        waiting = _b(j['waiting']),
        user = User(_m(j['user']));
  final String id, kind, post, body, thumb, title;
  final int created;
  bool seen, waiting;
  final User user;
  final List<User> more = [];
}

class Game {
  Game(J j)
      : name = _s(j['name']).isEmpty ? _s(j['game']) : _s(j['name']),
        cover = _s(j['cover']),
        n = _i(j['n'] ?? j['posts'] ?? j['count']),
        raw = j;
  final String name, cover;
  final int n;
  final J raw;
}
