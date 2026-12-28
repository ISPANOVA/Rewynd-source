import 'mine.dart';

/// One time a game was played, with the clips it left: from the PC's own notes when it sends them (then how long it was played is known),
/// otherwise clips of one game that were saved close to each other.
class Play {
  Play(this.game, this.from, this.to, {this.secs = 0, this.known = false});
  final String game;
  int from, to;

  /// Seconds really played (0 = not known).
  final int secs;
  final bool known;

  /// Newest first.
  final List<MyClip> clips = [];
  int get at => clips.first.at;
}

class PlayNote {
  const PlayNote(this.game, this.from, this.to, this.secs);
  final String game;
  final int from, to, secs;
}

/// [clips] newest first; the plays come back in the same order. Every clip is in exactly one of them.
List<Play> playsOf(List<MyClip> clips, List<PlayNote> notes) {
  const early = 60000, late = 10 * 60000, gap = 2 * 3600000; // a clip may be finished a little after the game was closed
  final out = <Play>[], byNote = <PlayNote, Play>{}, open = <String, Play>{};
  for (final c in clips) {
    PlayNote? n;
    if (c.from == From.pc) {
      for (final x in notes) {
        if (c.at < x.from - early || c.at > x.to + late || (c.game.isNotEmpty && x.game.isNotEmpty && c.game.toLowerCase() != x.game.toLowerCase())) continue;
        if (n == null || x.from > n.from) n = x; // two in reach: the later one
      }
    }
    if (n != null) {
      final note = n;
      (byNote[note] ??= () {
        final p = Play(note.game.isNotEmpty ? note.game : c.game, note.from, note.to, secs: note.secs, known: true);
        out.add(p);
        return p;
      }()).clips.add(c);
      continue;
    }
    final k = c.from == From.pc ? 'g:${c.game.toLowerCase()}' : c.from.name, last = open[k];
    if (last != null && last.clips.last.at - c.at <= gap) {
      last.clips.add(c);
      last.from = c.at;
    } else {
      final p = Play(c.from == From.pc ? c.game : '', c.at, c.at)..clips.add(c);
      open[k] = p;
      out.add(p);
    }
  }
  return out;
}
