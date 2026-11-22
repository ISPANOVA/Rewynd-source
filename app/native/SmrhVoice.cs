// rewynd-voice.exe — offline voice trigger, very light on CPU/RAM.
//   rewynd-voice.exe run <config.txt>
//   rewynd-voice.exe enroll <out.wav> <maxSeconds> [micId]
// Two engines:
//   1) "Sample" matching (ANY language incl. Arabic): you record your phrase 3 times, we match MFCC + DTW.
//   2) Windows speech (SAPI) for typed English phrases ("clip that").
// config.txt lines:  mic=<id|default>   threshold=<float>   debug=1
//                    phrase=<id>|<typed text or empty>|<wav1;wav2;wav3>
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Threading;

namespace Smrh
{
    static class VoiceMain
    {
        static readonly object outLock = new object();
        static DateTime lastHit = DateTime.MinValue;
        static void Out(string s) { lock (outLock) { Console.WriteLine(s); Console.Out.Flush(); } }

        class Phrase { public string Id, Text; public List<float[][]> Templates = new List<float[][]>(); }

        [MTAThread]
        static int Main(string[] args)
        {
            Smrh.OutFix.Utf8();
            try
            {
                if (args.Length >= 3 && args[0] == "enroll") return Enroll(args[1], double.Parse(args[2], System.Globalization.CultureInfo.InvariantCulture), args.Length > 3 ? args[3] : "default");
                if (args.Length >= 2 && args[0] == "run") return Run(args[1]);
                if (args.Length >= 3 && args[0] == "calibrate")
                {
                    // mean pairwise DTW distance between the user's own samples -> used to pick the threshold
                    var f = new List<float[][]>();
                    for (int i = 1; i < args.Length; i++) f.Add(Mfcc.Features(Wav.Read16k(args[i])));
                    double sum = 0, max = 0; int n = 0;
                    for (int i = 0; i < f.Count; i++) for (int j = i + 1; j < f.Count; j++) { double d = Mfcc.Dtw(f[i], f[j]); sum += d; n++; if (d > max) max = d; }
                    Out("CALIB " + (sum / Math.Max(1, n)).ToString("0.00", System.Globalization.CultureInfo.InvariantCulture) + " " + max.ToString("0.00", System.Globalization.CultureInfo.InvariantCulture));
                    return 0;
                }
                Console.Error.WriteLine("usage: run <config> | enroll <out.wav> <sec> [mic]");
                return 2;
            }
            catch (Exception e) { Out("ERROR " + e.Message.Replace('\n', ' ')); return 1; }
        }

        static void Hit(string id, double score)
        {
            if ((DateTime.Now - lastHit).TotalSeconds < 5) return;
            lastHit = DateTime.Now;
            Out("HIT " + id + " " + score.ToString("0.00", System.Globalization.CultureInfo.InvariantCulture));
        }

        static int Run(string cfgPath)
        {
            string mic = "default"; double threshold = 7.5; bool debug = false;
            var phrases = new List<Phrase>();
            foreach (var raw in File.ReadAllLines(cfgPath, Encoding.UTF8))
            {
                var line = raw.Trim(); int eq = line.IndexOf('='); if (eq < 0) continue;
                string k = line.Substring(0, eq), v = line.Substring(eq + 1);
                if (k == "mic") mic = v;
                else if (k == "threshold") threshold = double.Parse(v, System.Globalization.CultureInfo.InvariantCulture);
                else if (k == "debug") debug = v == "1";
                else if (k == "phrase")
                {
                    var p = v.Split('|'); var ph = new Phrase { Id = p[0], Text = p.Length > 1 ? p[1] : "" };
                    if (p.Length > 2) foreach (var w in p[2].Split(';')) if (w.Length > 0 && File.Exists(w)) ph.Templates.Add(Mfcc.Features(Wav.Read16k(w)));
                    phrases.Add(ph);
                }
            }
            new Thread(() => { try { Console.In.ReadToEnd(); } catch { } Environment.Exit(0); }) { IsBackground = true }.Start();

            // Engine 2: Windows speech for typed phrases
            var typed = phrases.FindAll(p => !string.IsNullOrEmpty(p.Text) && p.Templates.Count == 0);
            if (typed.Count > 0) StartSapi(typed);

            // Engine 1: sample matching
            var sampled = phrases.FindAll(p => p.Templates.Count > 0);
            Out("READY " + sampled.Count + " " + typed.Count);
            if (sampled.Count == 0 && !debug) { Thread.Sleep(Timeout.Infinite); return 0; } // the voice page still shows the mic level

            var vad = new Vad();
            vad.OnSegment = seg =>
            {
                var f = Mfcc.Features(seg);
                if (f.Length < 15) return;
                // a phrase only fires when it matches MOST of the user's own recordings (not just one): kills random noises / mic clicks
                string best = null; double bestD = double.MaxValue;
                foreach (var ph in sampled)
                {
                    var ds = new List<double>();
                    foreach (var t in ph.Templates)
                    {
                        double ratio = (double)f.Length / t.Length;
                        if (ratio < 0.6 || ratio > 1.65) continue;
                        ds.Add(Mfcc.Dtw(f, t));
                    }
                    if (ds.Count == 0) continue;
                    ds.Sort();
                    int need = Math.Min(2, ph.Templates.Count);
                    if (ds.Count < need) continue;
                    double d = ds[need - 1];           // 2nd-best match must ALSO be close
                    if (d < bestD) { bestD = d; best = ph.Id; }
                }
                if (best == null) return;
                if (debug) Out("SCORE " + best + " " + bestD.ToString("0.00", System.Globalization.CultureInfo.InvariantCulture));
                if (bestD <= threshold) Hit(best, bestD);
            };
            if (debug) vad.OnLevel = lv => Out("LEVEL " + lv);
            bool lb;
            var client = Wasapi.Open("mic", mic, out lb);
            Wasapi.Pump(client, (b, n) => vad.Feed(b, n), () => true);
            return 0;
        }

        static void StartSapi(List<Phrase> typed)
        {
            try
            {
                var eng = new System.Speech.Recognition.SpeechRecognitionEngine();
                var choices = new System.Speech.Recognition.Choices();
                var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                foreach (var p in typed) { choices.Add(p.Text); map[p.Text] = p.Id; }
                eng.LoadGrammar(new System.Speech.Recognition.Grammar(new System.Speech.Recognition.GrammarBuilder(choices)));
                eng.SetInputToDefaultAudioDevice();
                eng.SpeechRecognized += (s, e) =>
                {
                    if (e.Result.Confidence >= 0.62 && map.ContainsKey(e.Result.Text)) Hit(map[e.Result.Text], e.Result.Confidence);
                };
                eng.RecognizeAsync(System.Speech.Recognition.RecognizeMode.Multiple);
            }
            catch (Exception e) { Out("SAPI_UNAVAILABLE " + e.Message.Replace('\n', ' ')); }
        }

        static int Enroll(string outWav, double maxSec, string mic)
        {
            var vad = new Vad(); short[] got = null;
            vad.OnSegment = seg => { if (got == null) got = seg; };
            bool lb; var client = Wasapi.Open("mic", mic, out lb);
            var start = DateTime.Now;
            Out("RECORDING");
            Wasapi.Pump(client, (b, n) => vad.Feed(b, n), () => got == null && (DateTime.Now - start).TotalSeconds < maxSec);
            if (got == null) { vad.Flush(); }
            if (got == null) { Out("NOSPEECH"); return 3; }
            Wav.Write16k(outWav, got);
            Out("OK " + (got.Length * 1000 / 16000));
            return 0;
        }
    }

    /// Energy VAD with adaptive noise floor. Input: 48k stereo s16 -> internally 16k mono.
    class Vad
    {
        public Action<short[]> OnSegment; public Action<int> OnLevel;
        readonly List<short> pre = new List<short>(), cur = new List<short>();
        readonly short[] frame = new short[160]; int fi = 0;
        double noise = -60, peak = -120, lvlPeak = -150; int calibN = 0; bool inSpeech = false; int speechRun = 0, silenceRun = 0, levelTick = 0;
        int acc = 0, accN = 0;

        public void Feed(byte[] b, int n)
        {
            for (int i = 0; i + 3 < n; i += 4)
            {
                int l = (short)(b[i] | (b[i + 1] << 8)), r = (short)(b[i + 2] | (b[i + 3] << 8));
                acc += (l + r) / 2; accN++;
                if (accN == 3) { Push((short)(acc / 3)); acc = 0; accN = 0; }
            }
        }

        void Push(short s)
        {
            frame[fi++] = s;
            if (fi < frame.Length) return;
            fi = 0;
            double e = 0; foreach (var x in frame) e += (double)x * x;
            double db = 10 * Math.Log10(e / frame.Length / (32768.0 * 32768.0) + 1e-12);
            if (db > lvlPeak) lvlPeak = db;
            if (OnLevel != null && ++levelTick % 10 == 0) { OnLevel(Math.Max(0, Math.Min(100, (int)((lvlPeak + 90) * 1.45)))); lvlPeak = -150; } // loudest of the last 100 ms
            // mic muted (hardware button / Windows) sends pure digital silence: forget everything, relearn the room when it comes back
            bool digitalSilence = e == 0 || db < -118; // mic muted, or its noise gate closed: never learn the room from this
            if (calibN < 20 && !digitalSilence) { calibN++; noise = calibN == 1 ? db : Math.Min(noise, db); if (calibN < 8) return; } // learn the room noise from the quietest frames
            bool sp = db > noise + 10 && db > -85; // relative to the room: quiet laptop mics work too
            if (digitalSilence) { } else if (!sp) noise = noise * 0.98 + db * 0.02; else noise = noise * 0.999 + db * 0.001;
            if (noise < -85) noise = -85;

            if (!inSpeech)
            {
                pre.AddRange(frame); if (pre.Count > 160 * 15) pre.RemoveRange(0, pre.Count - 160 * 15);
                speechRun = sp ? speechRun + 1 : 0;
                if (speechRun >= 3) { inSpeech = true; cur.Clear(); cur.AddRange(pre); silenceRun = 0; peak = db; }
            }
            else
            {
                cur.AddRange(frame); if (db > peak) peak = db;
                silenceRun = sp ? 0 : silenceRun + 1;
                if (cur.Count > 16000 * 3) { inSpeech = false; cur.Clear(); pre.Clear(); speechRun = 0; noise += 2; return; } // too long: not a command (or noise floor too low)
                if (silenceRun >= 14) Flush(); // 140 ms of silence ends the phrase -> fast response
            }
        }

        public void Flush()
        {
            if (!inSpeech) return;
            inSpeech = false; speechRun = 0; pre.Clear();
            int trim = Math.Max(0, cur.Count - 160 * 12);
            var seg = cur.GetRange(0, trim).ToArray(); cur.Clear();
            if (seg.Length > 16000 / 4 && peak > noise + 16 && OnSegment != null) OnSegment(seg); // real speech is clearly louder than the room
        }
    }

    static class Mfcc
    {
        const int N = 400, Hop = 160, Fft = 512, Mels = 26, Ceps = 12;
        static double[][] filters; static double[] window;

        static void Init()
        {
            if (filters != null) return;
            window = new double[N]; for (int i = 0; i < N; i++) window[i] = 0.54 - 0.46 * Math.Cos(2 * Math.PI * i / (N - 1));
            Func<double, double> mel = hz => 2595 * Math.Log10(1 + hz / 700), inv = mm => 700 * (Math.Pow(10, mm / 2595) - 1);
            double lo = mel(60), hi = mel(7600); var pts = new int[Mels + 2];
            for (int i = 0; i < pts.Length; i++) pts[i] = (int)Math.Floor((Fft + 1) * inv(lo + (hi - lo) * i / (Mels + 1)) / 16000);
            filters = new double[Mels][];
            for (int m = 1; m <= Mels; m++)
            {
                var f = new double[Fft / 2 + 1];
                for (int k = pts[m - 1]; k < pts[m]; k++) f[k] = (k - pts[m - 1]) / (double)Math.Max(1, pts[m] - pts[m - 1]);
                for (int k = pts[m]; k < pts[m + 1]; k++) f[k] = (pts[m + 1] - k) / (double)Math.Max(1, pts[m + 1] - pts[m]);
                filters[m - 1] = f;
            }
        }

        public static float[][] Features(short[] s)
        {
            Init();
            var frames = new List<float[]>();
            var re = new double[Fft]; var im = new double[Fft];
            for (int start = 0; start + N <= s.Length; start += Hop)
            {
                Array.Clear(re, 0, Fft); Array.Clear(im, 0, Fft);
                double prev = start > 0 ? s[start - 1] : 0;
                for (int i = 0; i < N; i++) { double x = s[start + i]; re[i] = (x - 0.97 * prev) * window[i]; prev = x; }
                FFT(re, im);
                var logm = new double[Mels];
                for (int m = 0; m < Mels; m++)
                {
                    double e = 0; var f = filters[m];
                    for (int k = 0; k < f.Length; k++) if (f[k] > 0) e += f[k] * (re[k] * re[k] + im[k] * im[k]);
                    logm[m] = Math.Log(e + 1e-6);
                }
                var c = new float[Ceps];
                for (int i = 1; i <= Ceps; i++)
                {
                    double sum = 0; for (int m = 0; m < Mels; m++) sum += logm[m] * Math.Cos(Math.PI * i * (m + 0.5) / Mels);
                    c[i - 1] = (float)sum;
                }
                frames.Add(c);
            }
            // cepstral mean normalisation -> robust to mic / room differences
            if (frames.Count > 0)
            {
                var mean = new double[Ceps]; foreach (var f in frames) for (int i = 0; i < Ceps; i++) mean[i] += f[i];
                for (int i = 0; i < Ceps; i++) mean[i] /= frames.Count;
                foreach (var f in frames) for (int i = 0; i < Ceps; i++) f[i] = (float)(f[i] - mean[i]);
            }
            return frames.ToArray();
        }

        public static double Dtw(float[][] a, float[][] b)
        {
            int n = a.Length, m = b.Length; var prev = new double[m + 1]; var cur = new double[m + 1];
            var plen = new int[m + 1]; var clen = new int[m + 1];
            for (int j = 0; j <= m; j++) prev[j] = double.MaxValue; prev[0] = 0;
            int band = Math.Max(Math.Abs(n - m) + 10, Math.Max(n, m) / 3);
            for (int i = 1; i <= n; i++)
            {
                cur[0] = double.MaxValue;
                for (int j = 1; j <= m; j++)
                {
                    if (Math.Abs(i * m / n - j) > band) { cur[j] = double.MaxValue; continue; }
                    double d = 0; for (int k = 0; k < Ceps; k++) { double t = a[i - 1][k] - b[j - 1][k]; d += t * t; }
                    d = Math.Sqrt(d);
                    double best = prev[j - 1]; int bl = plen[j - 1];
                    if (prev[j] < best) { best = prev[j]; bl = plen[j]; }
                    if (cur[j - 1] < best) { best = cur[j - 1]; bl = clen[j - 1]; }
                    cur[j] = best == double.MaxValue ? double.MaxValue : best + d; clen[j] = bl + 1;
                }
                var t1 = prev; prev = cur; cur = t1; var t2 = plen; plen = clen; clen = t2;
            }
            return prev[m] == double.MaxValue ? double.MaxValue : prev[m] / Math.Max(1, plen[m]);
        }

        static void FFT(double[] re, double[] im)
        {
            int n = re.Length;
            for (int i = 1, j = 0; i < n; i++)
            {
                int bit = n >> 1; for (; (j & bit) != 0; bit >>= 1) j ^= bit; j ^= bit;
                if (i < j) { double t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
            }
            for (int len = 2; len <= n; len <<= 1)
            {
                double ang = -2 * Math.PI / len, wr = Math.Cos(ang), wi = Math.Sin(ang);
                for (int i = 0; i < n; i += len)
                {
                    double cr = 1, ci = 0;
                    for (int k = 0; k < len / 2; k++)
                    {
                        int a = i + k, b = i + k + len / 2;
                        double xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
                        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
                        double t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
                    }
                }
            }
        }
    }

    static class Wav
    {
        public static void Write16k(string path, short[] s)
        {
            using (var w = new BinaryWriter(File.Create(path)))
            {
                w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write(36 + s.Length * 2); w.Write(Encoding.ASCII.GetBytes("WAVEfmt "));
                w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(16000); w.Write(32000); w.Write((short)2); w.Write((short)16);
                w.Write(Encoding.ASCII.GetBytes("data")); w.Write(s.Length * 2); foreach (var x in s) w.Write(x);
            }
        }
        public static short[] Read16k(string path)
        {
            var b = File.ReadAllBytes(path); int pos = 12;
            while (pos + 8 < b.Length)
            {
                string id = Encoding.ASCII.GetString(b, pos, 4); int len = BitConverter.ToInt32(b, pos + 4);
                if (id == "data") { var s = new short[Math.Min(len, b.Length - pos - 8) / 2]; Buffer.BlockCopy(b, pos + 8, s, 0, s.Length * 2); return s; }
                pos += 8 + len;
            }
            return new short[0];
        }
    }
}
