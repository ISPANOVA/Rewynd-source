// qumrh-audio.exe
//   qumrh-audio.exe capture <system|mic|include|exclude|silence> <pipeName> [deviceId|pid]
//   qumrh-audio.exe list-mics
//   qumrh-audio.exe foreground            -> prints "exeName|window title" of the focused window
// Audio goes into a named pipe (\\.\pipe\<pipeName>) that FFmpeg reads as raw s16le 48k stereo.
using System;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace Smrh
{
    static class AudioMain
    {
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);

        static volatile bool running = true;

        // ---- voice-chat app detection (native process snapshot: instant, no PowerShell) ----
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct PROCESSENTRY32W
        {
            public uint dwSize, cntUsage, th32ProcessID; public IntPtr th32DefaultHeapID; public uint th32ModuleID, cntThreads, th32ParentProcessID;
            public int pcPriClassBase; public uint dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
        }
        [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr snap, ref PROCESSENTRY32W e);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr snap, ref PROCESSENTRY32W e);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

        // priority order: the first one running becomes the separate voice track
        static readonly string[][] VoiceApps = {
            new[]{"discord","Discord"}, new[]{"discordcanary","Discord Canary"}, new[]{"discordptb","Discord PTB"}, new[]{"vesktop","Vesktop"},
            new[]{"ts3client_win64","TeamSpeak"}, new[]{"ts3client_win32","TeamSpeak"}, new[]{"teamspeak","TeamSpeak"},
            new[]{"ms-teams","Microsoft Teams"}, new[]{"teams","Microsoft Teams"}, new[]{"zoom","Zoom"}, new[]{"skype","Skype"},
            new[]{"telegram","Telegram"}, new[]{"whatsapp","WhatsApp"}, new[]{"whatsapp.root","WhatsApp"}, new[]{"slack","Slack"},
            new[]{"guilded","Guilded"}, new[]{"mumble","Mumble"}, new[]{"element","Element"}, new[]{"viber","Viber"}, new[]{"revolt","Revolt"}
        };

        static string VoiceAppsJson()
        {
            var list = new System.Collections.Generic.List<PROCESSENTRY32W>();
            IntPtr snap = CreateToolhelp32Snapshot(2, 0);
            var e = new PROCESSENTRY32W(); e.dwSize = (uint)Marshal.SizeOf(typeof(PROCESSENTRY32W));
            if (Process32FirstW(snap, ref e)) { do { list.Add(e); } while (Process32NextW(snap, ref e)); }
            CloseHandle(snap);
            var byPid = new System.Collections.Generic.Dictionary<uint, string>();
            foreach (var p in list) byPid[p.th32ProcessID] = p.szExeFile.ToLowerInvariant();
            var sb = new StringBuilder("[");
            bool first = true;
            foreach (var app in VoiceApps)
            {
                string exe = app[0] + ".exe";
                foreach (var p in list)
                {
                    if (p.szExeFile.ToLowerInvariant() != exe) continue;
                    string parent; byPid.TryGetValue(p.th32ParentProcessID, out parent);
                    if (parent == exe) continue; // child of the same app -> not the root
                    if (!first) sb.Append(","); first = false;
                    sb.Append("{\"name\":\"" + app[1] + "\",\"exe\":\"" + app[0] + "\",\"pid\":" + p.th32ProcessID + "}");
                    break;
                }
            }
            return sb.Append("]").ToString();
        }

        [MTAThread]
        static int Main(string[] args)
        {
            try
            {
                if (args.Length == 0) { Console.Error.WriteLine("usage: capture|list-mics|foreground"); return 2; }
                if (args[0] == "list-mics") { Smrh.OutFix.Utf8(); Console.WriteLine(Wasapi.ListDevices(1)); return 0; }
                if (args[0] == "voice-apps") { Console.WriteLine(VoiceAppsJson()); return 0; }
                if (args[0] == "keys") return Keys(args);
                if (args[0] == "usage") return PcUse.Run(args);
                if (args[0] == "rumble") return Rumble(args);
                if (args[0] == "windows") { Smrh.OutFix.Utf8(); Console.WriteLine(WindowsJson()); return 0; }
                if (args[0] == "fgwatch") return FgWatch();
                if (args[0] == "foreground") { Smrh.OutFix.Utf8(); Console.WriteLine(Foreground()); return 0; }
                if (args[0] == "trim") return Trim(args);
                // --t0=<unix ms>: every track starts at the same instant (perfect sync between tracks and with the picture)
                var plain = new System.Collections.Generic.List<string>();
                foreach (var a in args) { if (a.StartsWith("--t0=")) { long t; if (long.TryParse(a.Substring(5), out t)) Wasapi.T0 = t; } else plain.Add(a); }
                args = plain.ToArray();
                if (args[0] != "capture" || args.Length < 3) return 2;
                string mode = args[1], pipe = args[2], arg = args.Length > 3 ? args[3] : "";

                // Exit when the parent (Rewynd) dies, so no orphan helpers stay alive.
                new Thread(() => { try { Console.In.ReadToEnd(); } catch { } running = false; Environment.Exit(0); }) { IsBackground = true }.Start();

                if (pipe == "-")
                {
                    // raw audio straight to stdout (Smart Save reads the mic this way)
                    var so = Console.OpenStandardOutput();
                    Action<byte[], int> outSink = (b, n) => { so.Write(b, 0, n); so.Flush(); };
                    IAudioClient oc;
                    try { bool lb0; oc = Wasapi.Open(mode, arg, out lb0); }
                    catch (Exception e) { Console.Error.WriteLine("FALLBACK silence: " + e.Message); Silence(outSink); return 0; }
                    Wasapi.Pump(oc, outSink, () => running);
                    return 0;
                }
                using (var server = new NamedPipeServerStream(pipe, PipeDirection.Out, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous, 0, 1 << 20))
                {
                    Console.Error.WriteLine("READY " + pipe);
                    // capture starts NOW (on the shared clock); what arrives before FFmpeg connects is kept and sent first
                    var backlog = new MemoryStream(); bool connected = false; object gate = new object();
                    server.BeginWaitForConnection(ar => { try { server.EndWaitForConnection(ar); lock (gate) { if (backlog.Length > 0) server.Write(backlog.GetBuffer(), 0, (int)backlog.Length); backlog.SetLength(0); connected = true; } } catch { running = false; } }, null);
                    Action<byte[], int> sink = (b, n) => { lock (gate) { if (connected) server.Write(b, 0, n); else if (backlog.Length < 48000 * 4 * 20) backlog.Write(b, 0, n); } };
                    Func<bool> alive = () => running && (!connected || server.IsConnected);
                    if (mode == "silence") { Silence(sink, alive); return 0; }
                    IAudioClient client = null;
                    try { bool lb; client = Wasapi.Open(mode, arg, out lb); }
                    catch (Exception e)
                    {
                        // Source unavailable (no mic, app closed...) -> keep the track alive with silence.
                        Console.Error.WriteLine("FALLBACK silence: " + e.Message);
                        Silence(sink, alive); return 0;
                    }
                    Wasapi.Pump(client, sink, alive);
                }
                return 0;
            }
            catch (IOException) { return 0; } // FFmpeg closed the pipe
            catch (Exception e) { Console.Error.WriteLine("ERROR " + e.Message); return 1; }
        }

        static void Silence(Action<byte[], int> sink) { Silence(sink, () => running); }
        static void Silence(Action<byte[], int> sink, Func<bool> alive)
        {
            double start = Wasapi.StartMs(); long written = 0;
            byte[] z = new byte[Wasapi.SampleRate * Wasapi.BlockAlign / 50];
            while (alive())
            {
                Thread.Sleep(10);
                long expected = (long)(Wasapi.Elapsed(start) * Wasapi.SampleRate);
                while (expected - written >= z.Length / Wasapi.BlockAlign) { sink(z, z.Length); written += z.Length / Wasapi.BlockAlign; }
            }
        }

        // ---- hotkeys heard by looking at the keys : works even when another app (NVIDIA, Discord...) holds the same keys ----
        [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vKey);
        static bool Down(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }
        static bool Hit(int vk) { short st = GetAsyncKeyState(vk); return (st & 0x8001) != 0; }
        // ---- game controllers (Xbox, and PlayStation through Steam / DS4Windows / DSX which present it as Xbox) ----
        [StructLayout(LayoutKind.Sequential)] struct XState { public uint Packet; public ushort Buttons; public byte LT, RT; public short LX, LY, RX, RY; }
        [DllImport("xinput1_4.dll", EntryPoint = "XInputGetState")] static extern int XGet14(int i, out XState s);
        [DllImport("xinput9_1_0.dll", EntryPoint = "XInputGetState")] static extern int XGet91(int i, out XState s);
        [StructLayout(LayoutKind.Sequential)] struct XVib { public ushort L, R; }
        [DllImport("xinput1_4.dll", EntryPoint = "XInputSetState")] static extern int XSet14(int i, ref XVib v);
        [DllImport("xinput9_1_0.dll", EntryPoint = "XInputSetState")] static extern int XSet91(int i, ref XVib v);
        static void SetAll(ushort l, ushort r)
        {
            var v = new XVib { L = l, R = r };
            for (int i = 0; i < 4; i++) { try { XSet14(i, ref v); } catch { try { XSet91(i, ref v); } catch { } } }
        }
        // rumble <strength 0-65535> <on,off,on,...ms> : a short buzz on every connected controller (you feel the save without looking)
        static int Rumble(string[] args)
        {
            int str = 42000; if (args.Length > 1) int.TryParse(args[1], out str);
            string pat = args.Length > 2 ? args[2] : "120";
            var parts = pat.Split(',');
            try
            {
                for (int i = 0; i < parts.Length; i++)
                {
                    int ms; if (!int.TryParse(parts[i], out ms)) continue;
                    if (i % 2 == 0) SetAll((ushort)Math.Min(65535, str), (ushort)Math.Min(65535, str)); else SetAll(0, 0);
                    Thread.Sleep(Math.Max(10, Math.Min(2000, ms)));
                }
            }
            finally { SetAll(0, 0); }
            return 0;
        }
        static int xinputDll = 0; // 0 unknown, 1 = 1_4, 2 = 9_1_0, -1 none
        static int PadButtons()
        {
            int all = 0;
            for (int i = 0; i < 4; i++)
            {
                XState st; int r = -1;
                try { if (xinputDll >= 0 && xinputDll != 2) { r = XGet14(i, out st); xinputDll = 1; } else if (xinputDll == 2) r = XGet91(i, out st); else st = new XState(); }
                catch { try { xinputDll = 2; r = XGet91(i, out st); } catch { xinputDll = -1; st = new XState(); } }
                if (r == 0) { all |= st.Buttons; if (st.LT > 120) all |= 0x400 /* LT */; if (st.RT > 120) all |= 0x800; }
            }
            return all;
        }
        // args: keys <id>=<vk>,<mods>  ...   mods bits: 1 Ctrl, 2 Alt, 4 Shift, 8 Win
        //   vk 4/5/6 = middle / side mouse buttons;  vk >= 0x10000 = controller buttons (mask = vk - 0x10000, all held together)
        // 1.4.7 "keys on the video" (off until it is turned on, and only while a game is in front): the same loop also notes when the
        // usual game keys go down and up. Only these keys, nothing else is looked at. One line each: IN <unix ms> <key> <1|0>
        static readonly string[] RecName = { "Tab", "1", "2", "3", "4", "5", "Q", "W", "E", "R", "A", "S", "D", "F", "G", "Shift", "Z", "X", "C", "V", "Ctrl", "Alt", "Space", "ML", "MR", "MM", "M4", "M5" };
        static readonly int[] RecVk = { 9, 0x31, 0x32, 0x33, 0x34, 0x35, 0x51, 0x57, 0x45, 0x52, 0x41, 0x53, 0x44, 0x46, 0x47, 0x10, 0x5A, 0x58, 0x43, 0x56, 0x11, 0x12, 0x20, 1, 2, 4, 5, 6 };
        static readonly string[] PadName = { "pU", "pD", "pL", "pR", "pSt", "pBk", "pL3", "pR3", "pLB", "pRB", "pLT", "pRT", "pA", "pB", "pX", "pY" };
        static volatile bool recOn = false;
        static int Dir(short x, short y) // a stick: 0 = at rest, 1-8 = up, then clockwise
        {
            double m = Math.Sqrt((double)x * x + (double)y * y); if (m < 12000) return 0;
            return (int)Math.Round(((Math.Atan2(x, y) + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8 + 1;
        }
        static readonly DateTime Epoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        static void RecPoll(bool[] held, ref int padWas, ref int lsWas, ref int rsWas, ref int padAt, ref int padI, bool on)
        {
            StringBuilder sb = null; long ms = 0;
            Action<string, int> put = (n, v) => { if (sb == null) { sb = new StringBuilder(); ms = (long)(DateTime.UtcNow - Epoch).TotalMilliseconds; } sb.Append("IN ").Append(ms).Append(' ').Append(n).Append(' ').Append(v).Append('\n'); };
            for (int i = 0; i < RecVk.Length; i++) { bool d = on && Down(RecVk[i]); if (d != held[i]) { held[i] = d; put(RecName[i], d ? 1 : 0); } }
            int b = 0, ls = 0, rs = 0;
            if (on && xinputDll >= 0)
            {
                // the connected controller only: asking for one that is not there is slow, so an empty place is looked at once every 2 seconds
                int now = Environment.TickCount; if (padI < 0 && now - padAt > 2000) { padAt = now; for (int i = 0; i < 4 && padI < 0; i++) { XState t; if (PadGet(i, out t) == 0) padI = i; } }
                if (padI >= 0) { XState st; if (PadGet(padI, out st) == 0) { b = st.Buttons; if (st.LT > 60) b |= 0x400; if (st.RT > 60) b |= 0x800; ls = Dir(st.LX, st.LY); rs = Dir(st.RX, st.RY); } else { padI = -1; padAt = now; } }
            }
            if (b != padWas) { for (int i = 0; i < 16; i++) if (((b ^ padWas) >> i & 1) != 0) put(PadName[i], b >> i & 1); padWas = b; }
            if (ls != lsWas) { put("sL", ls); lsWas = ls; } if (rs != rsWas) { put("sR", rs); rsWas = rs; }
            if (sb != null) { Console.Out.Write(sb.ToString()); Console.Out.Flush(); }
        }
        static int PadGet(int i, out XState st)
        {
            try { if (xinputDll != 2) { int r = XGet14(i, out st); xinputDll = 1; return r; } return XGet91(i, out st); }
            catch { if (xinputDll == 2) { xinputDll = -1; st = new XState(); return -1; } xinputDll = 2; try { return XGet91(i, out st); } catch { xinputDll = -1; st = new XState(); return -1; } }
        }

        static int Keys(string[] args)
        {
            new Thread(() => { try { string l; while ((l = Console.In.ReadLine()) != null) { if (l.StartsWith("rec ")) recOn = l.Trim() == "rec 1"; } } catch { } Environment.Exit(0); }) { IsBackground = true }.Start();
            var recHeld = new bool[RecVk.Length]; int padWas = 0, lsWas = 0, rsWas = 0, padAt = Environment.TickCount - 5000, padI = -1; bool recWas = false;
            var ids = new System.Collections.Generic.List<string>(); var vks = new System.Collections.Generic.List<int>(); var mods = new System.Collections.Generic.List<int>();
            for (int i = 1; i < args.Length; i++)
            {
                int eq = args[i].LastIndexOf('='); if (eq < 0) continue;
                var p = args[i].Substring(eq + 1).Split(',');
                int vk, m; if (p.Length < 2 || !int.TryParse(p[0], out vk) || !int.TryParse(p[1], out m)) continue;
                ids.Add(args[i].Substring(0, eq)); vks.Add(vk); mods.Add(m);
            }
            var was = new bool[ids.Count];
            // forget every press from before we started (Windows remembers "pressed since last asked"): nothing fires at startup
            for (int r = 0; r < 2; r++) { foreach (int vk in vks) GetAsyncKeyState(vk); foreach (int vk in new[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) GetAsyncKeyState(vk); Thread.Sleep(150); }
            bool anyPad = false; foreach (int vk in vks) if (vk >= 0x10000) anyPad = true;
            int pad = anyPad ? PadButtons() : 0;
            for (int i = 0; i < ids.Count; i++) was[i] = vks[i] >= 0x10000 ? (pad & (vks[i] - 0x10000)) == (vks[i] - 0x10000) : Down(vks[i]); // a key held right now does not fire
            Console.Out.WriteLine("READY " + ids.Count); Console.Out.Flush();
            while (true)
            {
                bool rec = recOn; Thread.Sleep(rec ? 15 : 25);
                // "down now" OR "pressed since the last look" (catches very quick taps between two looks)
                int now = (Hit(0x11) ? 1 : 0) | (Hit(0x12) ? 2 : 0) | (Hit(0x10) ? 4 : 0) | ((Hit(0x5B) || Hit(0x5C)) ? 8 : 0);
                if (anyPad) pad = PadButtons();
                for (int i = 0; i < ids.Count; i++)
                {
                    if (vks[i] >= 0x10000)
                    {
                        int m = vks[i] - 0x10000; bool held = m != 0 && (pad & m) == m;
                        if (held && !was[i]) { Console.Out.WriteLine("KEY " + ids[i]); Console.Out.Flush(); }
                        was[i] = held; continue;
                    }
                    short st = GetAsyncKeyState(vks[i]);
                    bool d = (st & 0x8000) != 0, tapped = (st & 1) != 0;
                    if ((d || tapped) && !was[i] && now == mods[i]) { Console.Out.WriteLine("KEY " + ids[i]); Console.Out.Flush(); }
                    was[i] = d;
                }
                if (rec || recWas) { RecPoll(recHeld, ref padWas, ref lsWas, ref rsWas, ref padAt, ref padI, rec); recWas = rec; } // turned off: everything held is let go
            }
        }

        // ---- open windows, as "title:class:exe" (what the capture engine is told) ----
        delegate bool EnumWinProc(IntPtr h, IntPtr p);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumWinProc cb, IntPtr p);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
        [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int idx);
        static string Esc(string s) { return s.Replace("#", "#22").Replace(":", "#3A"); }
        static string JEsc(string s) { return s.Replace("\\", "\\\\").Replace("\"", "\\\""); }
        static string WindowsJson()
        {
            var sb = new StringBuilder("["); bool first = true; int self = Process.GetCurrentProcess().Id;
            EnumWindows((h, p) =>
            {
                if (!IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero) return true;          // owned popups out
                if ((GetWindowLong(h, -20) & 0x80) != 0) return true;                             // tool windows out
                var t = new StringBuilder(512); GetWindowText(h, t, 512); if (t.Length == 0) return true;
                var c = new StringBuilder(256); GetClassName(h, c, 256);
                int pid; GetWindowThreadProcessId(h, out pid); if (pid == self) return true;
                string exe = ""; try { exe = Process.GetProcessById(pid).ProcessName + ".exe"; } catch { }
                if (exe.Length == 0 || c.ToString() == "Progman" || c.ToString() == "Windows.UI.Core.CoreWindow") return true;
                string val = Esc(t.ToString()) + ":" + Esc(c.ToString()) + ":" + Esc(exe);
                sb.Append(first ? "" : ",").Append("{\"title\":\"" + JEsc(t.ToString()) + "\",\"exe\":\"" + JEsc(exe) + "\",\"value\":\"" + JEsc(val) + "\"}");
                first = false; return true;
            }, IntPtr.Zero);
            return sb.Append("]").ToString();
        }

        // fgwatch: prints "FG <exe>|<1 when the window fills its whole screen>" each time the focused app changes
        [StructLayout(LayoutKind.Sequential)] struct FgRect { public int L, T, R, B; }
        [StructLayout(LayoutKind.Sequential)] struct FgMon { public int cb; public FgRect Mon; public FgRect Work; public uint Flags; }
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out FgRect r);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
        [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref FgMon mi);
        [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
        [DllImport("psapi.dll")] static extern bool EmptyWorkingSet(IntPtr h);
        // trim <pid>...: hands the memory these Qumrh processes are not using right now back to Windows
        // (pages come back by themselves when they are needed again)
        static int Trim(string[] args)
        {
            for (int i = 1; i < args.Length; i++)
            {
                int pid;
                if (!int.TryParse(args[i], out pid) || pid <= 0) continue;
                IntPtr h = OpenProcess(0x0400 | 0x0100, false, pid); // query information + set quota
                if (h == IntPtr.Zero) continue;
                try { EmptyWorkingSet(h); } catch { }
                finally { CloseHandle(h); }
            }
            return 0;
        }
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, int flags, StringBuilder buf, ref int size);
        // the program's full path, also for games that run as administrator or behind an anti-cheat (limited query rights are enough)
        static string ExePath(int pid)
        {
            IntPtr h = OpenProcess(0x1000, false, pid);
            if (h == IntPtr.Zero) return "";
            try { var b = new StringBuilder(1024); int n = b.Capacity; return QueryFullProcessImageName(h, 0, b, ref n) ? b.ToString() : ""; }
            finally { CloseHandle(h); }
        }
        // the window the person was in before one of Qumrh's own windows over the game (the quick menu, the area picker) took the keyboard.
        // "mark" on stdin: one is about to open. "back": it is closing, the keyboard goes back to that window (a game gets it at once, no click needed)
        [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
        [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
        [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int how);
        [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
        [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
        static IntPtr before = IntPtr.Zero;
        static bool OverGame(IntPtr h) // one of Qumrh's windows that stay on top of everything
        {
            if ((GetWindowLong(h, -20) & 8) == 0) return false;
            int pid; GetWindowThreadProcessId(h, out pid); try { using (var p = Process.GetProcessById(pid)) return p.ProcessName.Equals("Qumrh", StringComparison.OrdinalIgnoreCase); } catch { return false; }
        }
        static void Before(IntPtr h) { if (h != IntPtr.Zero && h != before && !OverGame(h)) before = h; }
        static void Back()
        {
            IntPtr f = GetForegroundWindow(), b = before; if (b == IntPtr.Zero || b == f || !IsWindow(b) || (f != IntPtr.Zero && !OverGame(f))) return; // gone, or the person already went somewhere else
            int pid; uint me = GetCurrentThreadId(), t = f == IntPtr.Zero ? 0 : (uint)GetWindowThreadProcessId(f, out pid); bool on = t != 0 && t != me && AttachThreadInput(me, t, true);
            if (IsIconic(b)) ShowWindowAsync(b, 9); BringWindowToTop(b); SetForegroundWindow(b); if (on) AttachThreadInput(me, t, false);
        }
        static int FgWatch()
        {
            new Thread(() => { try { string l; while ((l = Console.In.ReadLine()) != null) { l = l.Trim(); if (l == "mark") Before(GetForegroundWindow()); else if (l == "back") Back(); } } catch { } Environment.Exit(0); }) { IsBackground = true }.Start();
            Smrh.OutFix.Utf8();
            string last = "", lastName = ""; int lastPid = -1;
            while (true)
            {
                try
                {
                    IntPtr h = GetForegroundWindow();
                    if (h != IntPtr.Zero)
                    {
                        Before(h);
                        int pid; GetWindowThreadProcessId(h, out pid);
                        string name = ""; if (pid == lastPid) name = lastName; else { try { using (var fp = Process.GetProcessById(pid)) name = fp.ProcessName; } catch { } lastPid = name.Length > 0 ? pid : -1; lastName = name; } // the name is asked for once per program, not every 1.5 seconds
                        bool full = false; FgRect r; int pct = 0;
                        if (GetWindowRect(h, out r))
                        {
                            var mi = new FgMon(); mi.cb = Marshal.SizeOf(typeof(FgMon));
                            if (GetMonitorInfo(MonitorFromWindow(h, 2), ref mi))
                            {
                                full = r.L <= mi.Mon.L && r.T <= mi.Mon.T && r.R >= mi.Mon.R && r.B >= mi.Mon.B;
                                // how much of its screen the window covers (a game played in a window still counts)
                                long w = Math.Max(0, Math.Min(r.R, mi.Mon.R) - Math.Max(r.L, mi.Mon.L)), hh = Math.Max(0, Math.Min(r.B, mi.Mon.B) - Math.Max(r.T, mi.Mon.T));
                                long area = (long)(mi.Mon.R - mi.Mon.L) * (mi.Mon.B - mi.Mon.T);
                                if (area > 0) pct = (int)(w * hh * 100 / area);
                            }
                        }
                        // window title and class too: the engine aims its game capture at exactly this window
                        var tt = new StringBuilder(512); GetWindowText(h, tt, 512); var cc = new StringBuilder(256); GetClassName(h, cc, 256);
                        string key = name + "|" + (full ? "1" : "0") + "|" + tt.ToString().Replace("|", " ") + "|" + cc.ToString().Replace("|", " ") + "|" + (pct / 10);
                        if (key != last && name.Length > 0)
                        {
                            last = key;
                            // only when something changed: where the program lives and what it calls itself (Steam folders, product names)
                            string exe = ExePath(pid), product = "";
                            try { if (exe.Length > 0) { var vi = FileVersionInfo.GetVersionInfo(exe); product = (vi.ProductName ?? "").Trim(); if (product.Length == 0) product = (vi.FileDescription ?? "").Trim(); } } catch { }
                            Console.Out.WriteLine("FG " + name + "|" + (full ? "1" : "0") + "|" + tt.ToString().Replace("|", " ") + "|" + cc.ToString().Replace("|", " ") + "|" + exe.Replace("|", " ") + "|" + pct + "|" + product.Replace("|", " ") + "|" + pid);
                            Console.Out.Flush();
                        }
                    }
                }
                catch { }
                Thread.Sleep(1500);
            }
        }
        static string Foreground()
        {
            IntPtr h = GetForegroundWindow();
            int pid; GetWindowThreadProcessId(h, out pid);
            var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
            string name = "";
            try { name = Process.GetProcessById(pid).ProcessName; } catch { }
            return name + "|" + sb.ToString().Replace("|", " ");
        }
    }
}
