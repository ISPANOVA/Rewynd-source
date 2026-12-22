// qumrh-record.exe — Qumrh's capture engine.
// Picture: full screen, one window, or the game only (game hook). Sound: our WASAPI captures (game without Discord,
// Discord alone, mic) handed to libobs with their real capture time, so picture and sound share ONE clock (perfect sync).
// Output: a never-ending recording cut into 2-second MPEG-TS pieces on disk (low RAM); Rewynd joins the pieces it needs.
//
// usage: qumrh-record.exe <config.txt>     (lives in <obs>\bin\64bit next to obs.dll)
// config lines: key=value  (see Rewynd src/recorder.js)
// stdout: READY | STARTED <encoder> <w>x<h> | ERROR <text> | LOG <text>      stdin: "stop" or EOF ends it
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace Smrh
{
    [StructLayout(LayoutKind.Sequential)]
    struct ObsVideoInfo { public IntPtr GraphicsModule; public uint FpsNum, FpsDen, BaseWidth, BaseHeight, OutputWidth, OutputHeight; public int OutputFormat; public uint Adapter; public byte GpuConversion; public int Colorspace, Range, ScaleType; }
    [StructLayout(LayoutKind.Sequential)]
    struct ObsAudioInfo { public uint SamplesPerSec; public int Speakers; }
    [StructLayout(LayoutKind.Sequential)]
    struct Vec2 { public float X, Y; }
    [StructLayout(LayoutKind.Sequential)]
    struct SourceAudio { public IntPtr D0, D1, D2, D3, D4, D5, D6, D7; public uint Frames; public int Speakers; public int Format; public uint SamplesPerSec; public ulong Timestamp; }
    [StructLayout(LayoutKind.Sequential)]
    struct SourceInfo { public IntPtr Id; public int Type; public uint OutputFlags; public IntPtr GetName, Create, Destroy; }

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate IntPtr GetNameFn(IntPtr typeData);
    [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate IntPtr CreateFn(IntPtr settings, IntPtr source);
    [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void DestroyFn(IntPtr data);

    static class O
    {
        const string L = "obs.dll"; const CallingConvention C = CallingConvention.Cdecl;
        [DllImport(L, CallingConvention = C)] [return: MarshalAs(UnmanagedType.U1)] public static extern bool obs_startup(byte[] locale, byte[] cfg, IntPtr store);
        [DllImport(L, CallingConvention = C)] public static extern void obs_shutdown();
        [DllImport(L, CallingConvention = C)] public static extern int obs_reset_video(ref ObsVideoInfo v);
        [DllImport(L, CallingConvention = C)] [return: MarshalAs(UnmanagedType.U1)] public static extern bool obs_reset_audio(ref ObsAudioInfo a);
        [DllImport(L, CallingConvention = C)] public static extern int obs_open_module(out IntPtr m, byte[] path, byte[] data);
        [DllImport(L, CallingConvention = C)] [return: MarshalAs(UnmanagedType.U1)] public static extern bool obs_init_module(IntPtr m);
        [DllImport(L, CallingConvention = C)] public static extern void obs_post_load_modules();
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_get_video();
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_get_audio();
        [DllImport(L, CallingConvention = C)] public static extern void obs_set_output_source(uint ch, IntPtr src);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_release(IntPtr src);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_data_create();
        [DllImport(L, CallingConvention = C)] public static extern void obs_data_release(IntPtr d);
        [DllImport(L, CallingConvention = C)] public static extern void obs_data_set_string(IntPtr d, byte[] n, byte[] v);
        [DllImport(L, CallingConvention = C)] public static extern void obs_data_set_int(IntPtr d, byte[] n, long v);
        [DllImport(L, CallingConvention = C)] public static extern void obs_data_set_bool(IntPtr d, byte[] n, [MarshalAs(UnmanagedType.U1)] bool v);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_source_create(byte[] id, byte[] name, IntPtr settings, IntPtr hk);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_source_create_private(byte[] id, byte[] name, IntPtr settings);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_update(IntPtr src, IntPtr settings);
        [DllImport(L, CallingConvention = C)] public static extern uint obs_source_get_width(IntPtr src);
        [UnmanagedFunctionPointer(C)] public delegate void AudioCapCb(IntPtr param, IntPtr src, IntPtr data, [MarshalAs(UnmanagedType.I1)] bool muted);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_add_audio_capture_callback(IntPtr src, AudioCapCb cb, IntPtr param);
        [DllImport(L, CallingConvention = C)] public static extern uint obs_source_get_height(IntPtr src);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_set_audio_mixers(IntPtr s, uint mixers);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_set_volume(IntPtr s, float v);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_filter_add(IntPtr s, IntPtr f);
        [DllImport(L, CallingConvention = C)] public static extern void obs_source_output_audio(IntPtr s, ref SourceAudio a);
        [DllImport(L, CallingConvention = C)] public static extern void obs_register_source_s(ref SourceInfo info, UIntPtr size);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_scene_create_private(byte[] name);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_scene_get_source(IntPtr scene);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_scene_add(IntPtr scene, IntPtr src);
        [DllImport(L, CallingConvention = C)] public static extern void obs_sceneitem_set_bounds_type(IntPtr item, int t);
        [DllImport(L, CallingConvention = C)] public static extern void obs_sceneitem_set_bounds_alignment(IntPtr item, uint a);
        [DllImport(L, CallingConvention = C)] public static extern void obs_sceneitem_set_bounds(IntPtr item, ref Vec2 b);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_get_source_properties(byte[] id);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_properties_get(IntPtr p, byte[] name);
        [DllImport(L, CallingConvention = C)] public static extern UIntPtr obs_property_list_item_count(IntPtr p);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_property_list_item_name(IntPtr p, UIntPtr i);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_property_list_item_string(IntPtr p, UIntPtr i);
        [DllImport(L, CallingConvention = C)] public static extern void obs_properties_destroy(IntPtr p);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_video_encoder_create(byte[] id, byte[] name, IntPtr settings, IntPtr hk);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_audio_encoder_create(byte[] id, byte[] name, IntPtr settings, UIntPtr mix, IntPtr hk);
        [DllImport(L, CallingConvention = C)] public static extern void obs_encoder_set_video(IntPtr e, IntPtr v);
        [DllImport(L, CallingConvention = C)] public static extern void obs_encoder_set_audio(IntPtr e, IntPtr a);
        [DllImport(L, CallingConvention = C)] public static extern void obs_encoder_release(IntPtr e);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_output_create(byte[] id, byte[] name, IntPtr settings, IntPtr hk);
        [DllImport(L, CallingConvention = C)] public static extern void obs_output_set_video_encoder(IntPtr o, IntPtr e);
        [DllImport(L, CallingConvention = C)] public static extern void obs_output_set_audio_encoder(IntPtr o, IntPtr e, UIntPtr idx);
        [DllImport(L, CallingConvention = C)] [return: MarshalAs(UnmanagedType.U1)] public static extern bool obs_output_start(IntPtr o);
        [DllImport(L, CallingConvention = C)] public static extern void obs_output_stop(IntPtr o);
        [DllImport(L, CallingConvention = C)] [return: MarshalAs(UnmanagedType.U1)] public static extern bool obs_output_active(IntPtr o);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_output_get_last_error(IntPtr o);
        [DllImport(L, CallingConvention = C)] public static extern void obs_output_release(IntPtr o);
        [DllImport(L, CallingConvention = C)] public static extern uint obs_output_get_frames_dropped(IntPtr o);
        [DllImport(L, CallingConvention = C)] public static extern int obs_output_get_total_frames(IntPtr o);
        [DllImport(L, CallingConvention = C)] public static extern ulong os_gettime_ns();
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_view_create();
        [DllImport(L, CallingConvention = C)] public static extern void obs_view_set_source(IntPtr view, uint ch, IntPtr src);
        [DllImport(L, CallingConvention = C)] public static extern IntPtr obs_view_add2(IntPtr view, ref ObsVideoInfo ovi);
        [DllImport(L, CallingConvention = C)] public static extern void obs_sceneitem_set_pos(IntPtr item, ref Vec2 pos);
        [StructLayout(LayoutKind.Sequential)] public struct Crop { public int Left, Top, Right, Bottom; }
        [DllImport(L, CallingConvention = C)] public static extern void obs_sceneitem_set_crop(IntPtr item, ref Crop crop);
        [DllImport(L, CallingConvention = C)] [return: MarshalAs(UnmanagedType.U1)] public static extern bool obs_sceneitem_set_visible(IntPtr item, [MarshalAs(UnmanagedType.U1)] bool on);
        public static byte[] U(string s) { return Encoding.UTF8.GetBytes((s ?? "") + "\0"); }
        public static string S(IntPtr p) { if (p == IntPtr.Zero) return ""; int n = 0; while (Marshal.ReadByte(p, n) != 0) n++; var b = new byte[n]; Marshal.Copy(p, b, 0, n); return Encoding.UTF8.GetString(b); }
    }

    // ---- audio sessions (which apps are making sound, per playback device) ----
    [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionManager2
    {
        [PreserveSig] int GetAudioSessionControl(IntPtr sessionGuid, int flags, out IntPtr control);
        [PreserveSig] int GetSimpleAudioVolume(IntPtr sessionGuid, int flags, out IntPtr volume);
        [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator sessions);
    }
    [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionEnumerator
    {
        [PreserveSig] int GetCount(out int count);
        [PreserveSig] int GetSession(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
    }
    [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioSessionControl2
    {
        // IAudioSessionControl
        [PreserveSig] int GetState(out int state);
        [PreserveSig] int GetDisplayName(out IntPtr name);
        [PreserveSig] int SetDisplayName(IntPtr name, IntPtr context);
        [PreserveSig] int GetIconPath(out IntPtr path);
        [PreserveSig] int SetIconPath(IntPtr path, IntPtr context);
        [PreserveSig] int GetGroupingParam(out Guid param);
        [PreserveSig] int SetGroupingParam(IntPtr param, IntPtr context);
        [PreserveSig] int RegisterAudioSessionNotification(IntPtr client);
        [PreserveSig] int UnregisterAudioSessionNotification(IntPtr client);
        // IAudioSessionControl2
        [PreserveSig] int GetSessionIdentifier(out IntPtr id);
        [PreserveSig] int GetSessionInstanceIdentifier(out IntPtr id);
        [PreserveSig] int GetProcessId(out uint pid);
    }
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct ProcEntry
    {
        public uint dwSize, cntUsage, th32ProcessID; public IntPtr th32DefaultHeapID; public uint th32ModuleID, cntThreads, th32ParentProcessID;
        public int pcPriClassBase; public uint dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
    }

    static class ObsHost
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool SetDllDirectory(string path);
        [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr ctx);
        static readonly object outLock = new object();
        static void Out(string s) { lock (outLock) { Console.Out.WriteLine(s); Console.Out.Flush(); } }
        static Dictionary<string, string> cfg = new Dictionary<string, string>();
        static string Get(string k, string d) { string v; return cfg.TryGetValue(k, out v) && v.Length > 0 ? v : d; }
        static long GetI(string k, long d) { long v; return long.TryParse(Get(k, ""), out v) ? v : d; }
        static volatile bool running = true;

        // keep delegates alive: libobs holds the function pointers
        static GetNameFn getName; static CreateFn create; static DestroyFn destroy; static IntPtr srcId, srcName;

        static IntPtr gameSrc = IntPtr.Zero; static string gameWin = null; static IntPtr gameWinSrc = IntPtr.Zero; static volatile bool gameFallback = false; static IntPtr devSrc = IntPtr.Zero; static IntPtr screenSrc = IntPtr.Zero;
        static IntPtr GameData(string win)
        {
            // 1.3.5: no "any full screen" grabbing — until Qumrh names a real game it captures nothing, so a full-screen
            // browser, video player or Discord is never recorded as a game
            bool any = string.IsNullOrEmpty(win);
            return Data("capture_mode", "window", "window", any ? "" : win, "priority", 2L /*same exe*/, "capture_cursor", GetI("cursor", 1) == 1,
                        "anti_cheat_hook", true, "capture_overlays", false, "hook_rate", 2L /*fast*/, "allow_transparency", false);
        }
        // screen recording: move the one-screen picture to another screen while it keeps recording ("screen <x>|<y>|<index>")
        static void SetScreen(string arg)
        {
            if (screenSrc == IntPtr.Zero) { Out("LOG screen switch: no single screen"); return; }
            var q = arg.Split('|'); if (q.Length < 2) return;
            string id = FindMonitor(q[0], q[1], q.Length > 2 ? int.Parse(q[2]) : -1);
            IntPtr d = Data("monitor_id", id, "method", 0L, "capture_cursor", GetI("cursor", 1) == 1, "force_sdr", true);
            O.obs_source_update(screenSrc, d); O.obs_data_release(d);
            Out("LOG screen now " + arg);
        }
        // 1.4.6: the final fix for "the game is black when Qumrh is opened after it".
        // 1) The game's name could arrive before the capture engine had finished loading (a busy PC, a game already running) and was
        //    thrown away: nothing was ever captured. It is now kept and used the moment the engine is ready (and it is in the run file too).
        // 2) A game that was open before Qumrh is not hooked at all (a late hook can give a black picture). While it is in front, its
        //    part of the screen is recorded - the same way "whole screen" works, which never depends on the game - and only while the
        //    game itself is in front, so nothing else on the screen is ever recorded in "game only".
        // 3) For every other game that same screen picture fills in until the hook gives a picture, so there is no black start either.
        static readonly object gameLock = new object(); static string gamePending = null;
        static IntPtr monSrc = IntPtr.Zero, monItem = IntPtr.Zero; static string monAt = "";
        static volatile bool hookOff = false;
        static void SetHook(bool on)
        {
            lock (gameLock)
            {
                if (gameSrc == IntPtr.Zero || string.IsNullOrEmpty(gameWin)) return;
                hookOff = !on;
                IntPtr d = GameData(on ? gameWin : ""); O.obs_source_update(gameSrc, d); O.obs_data_release(d);
                SetFallback(true);
                Out(on ? "HOOKON game hook back on" : "HOOKOFF game hook gave a black picture -> the game's part of the screen is recorded");
            }
        }
        [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
        [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr h, out long created, out long exited, out long kernel, out long user);
        [DllImport("kernel32.dll", EntryPoint = "CloseHandle")] static extern bool CloseProc(IntPtr h);
        static string GameExe(string win)
        {
            if (string.IsNullOrEmpty(win)) return "";
            string exe = win.Substring(win.LastIndexOf(':') + 1).Replace("#3A", ":").Replace("#22", "#");
            return exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? exe.Substring(0, exe.Length - 4) : exe;
        }
        // was the game open before Qumrh itself (not this engine, which always starts after the game)?
        static bool OpenBeforeQumrh(string win)
        {
            long t0 = GetI("appstart", 0); if (t0 <= 0) return true;
            try
            {
                var ps = Process.GetProcessesByName(GameExe(win)); if (ps.Length == 0) return false;
                long app = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(t0).ToFileTimeUtc();
                bool before = true;
                foreach (var p in ps)
                {
                    IntPtr h = OpenProcess(0x1000 /*limited query: also allowed for games run as administrator or behind an anti-cheat*/, false, p.Id); p.Dispose();
                    if (h == IntPtr.Zero) continue;
                    long c, e, k, u; if (GetProcessTimes(h, out c, out e, out k, out u) && c > app) before = false;
                    CloseProc(h);
                }
                return before;
            }
            catch { return true; }
        }
        static void SetGame(string win)
        {
            lock (gameLock)
            {
                if (gameSrc == IntPtr.Zero) { gamePending = win; Out("LOG game target kept until the engine is ready"); return; }
                if (win == gameWin) return;
                gameWin = win;
                hookOff = win.Length > 0 && OpenBeforeQumrh(win);
                IntPtr gd = GameData(hookOff ? "" : win); O.obs_source_update(gameSrc, gd); O.obs_data_release(gd);
                Out("LOG game target " + (win.Length > 0 ? win : "none (waiting for a game)"));
                SetFallback(win.Length > 0); // the game's window underneath (it is what stays when you switch to another window)
                if (hookOff) Out("HOOKOFF game was open before Qumrh -> the game's part of the screen is recorded");
            }
        }
        // ---- the screen picture of the game: shown only while the game is the window in front and the hook gives nothing ----
        [StructLayout(LayoutKind.Sequential)] struct WRect { public int L, T, R, B; }
        [StructLayout(LayoutKind.Sequential)] struct WPoint { public int X, Y; }
        [StructLayout(LayoutKind.Sequential)] struct WMon { public int cb; public WRect Mon; public WRect Work; public uint Flags; }
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
        [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out WRect r);
        [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref WPoint p);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
        [DllImport("user32.dll", EntryPoint = "GetMonitorInfoW")] static extern bool GetMonitorInfo(IntPtr m, ref WMon mi);
        static IntPtr MonData(string id) { return Data("monitor_id", id, "method", 0L, "capture_cursor", GetI("cursor", 1) == 1, "force_sdr", true); }
        // 1.4.7: a clip being put together reads and writes only when nobody else needs the drive (the game comes first)
        [DllImport("ntdll.dll")] static extern int NtSetInformationProcess(IntPtr h, int what, ref int v, int n);
        [DllImport("kernel32.dll", EntryPoint = "OpenProcess")] static extern IntPtr OpenProc(uint access, bool inherit, int pid);
        static void IoLow(string pid)
        {
            int id; if (!int.TryParse(pid, out id)) return;
            IntPtr h = OpenProc(0x0200, false, id); if (h == IntPtr.Zero) return;
            int low = 1; NtSetInformationProcess(h, 33, ref low, 4); CloseProc(h); // 33 = I/O priority, 1 = low
        }

        // 1.4.7: three black seconds each time a full-screen game took the screen (or on Alt+Tab back to it). Windows ends the
        // picture of the screen at that moment, and the capture only asked for a new one every 3 seconds. A source that has just
        // been shown asks at once, so a screen that lost its picture is hidden and shown again until Windows gives it back.
        class Scr { public IntPtr Src, Item; public bool Had; public int Lost; }
        static readonly List<Scr> screens = new List<Scr>();
        static void WatchScreen(IntPtr src, IntPtr item) { if (src != IntPtr.Zero && item != IntPtr.Zero) lock (screens) screens.Add(new Scr { Src = src, Item = item }); }
        static void LostWatch()
        {
            while (running)
            {
                Thread.Sleep(50);
                foreach (var s in screens)
                {
                    if (s.Item == monItem && !monOn) { s.Lost = 0; continue; } // the game's own screen picture rests now
                    if (O.obs_source_get_width(s.Src) > 0) { if (s.Lost > 0) Out("LOG screen picture back after " + s.Lost * 50 + " ms"); s.Had = true; s.Lost = 0; continue; }
                    if (!s.Had) continue; // still starting
                    s.Lost++;
                    if (s.Lost > 200 && s.Lost % 20 != 0) continue; // gone for 10 s (the screen is off): once a second is enough
                    O.obs_sceneitem_set_visible(s.Item, false); Thread.Sleep(40); O.obs_sceneitem_set_visible(s.Item, true);
                }
            }
        }
        static volatile bool monOn;

        static void ScreenWatch()
        {
            bool on = false; int lastPid = -1; string lastExe = ""; var crop = new O.Crop();
            while (running && monItem != IntPtr.Zero)
            {
                Thread.Sleep(100);
                try
                {
                    bool want = false; string w = gameWin;
                    if (!string.IsNullOrEmpty(w) && (hookOff || O.obs_source_get_width(gameSrc) == 0))
                    {
                        IntPtr h = GetForegroundWindow(); int pid = 0;
                        if (h != IntPtr.Zero) GetWindowThreadProcessId(h, out pid);
                        if (pid > 0 && pid != lastPid) { lastPid = pid; lastExe = ""; try { using (var p = Process.GetProcessById(pid)) lastExe = p.ProcessName; } catch { lastPid = -1; } }
                        if (pid > 0 && string.Equals(lastExe, GameExe(w), StringComparison.OrdinalIgnoreCase))
                        {
                            WRect c; var o = new WPoint(); var mi = new WMon(); mi.cb = Marshal.SizeOf(typeof(WMon));
                            if (GetClientRect(h, out c) && ClientToScreen(h, ref o) && GetMonitorInfo(MonitorFromWindow(h, 2), ref mi))
                            {
                                int mw = mi.Mon.R - mi.Mon.L, mh = mi.Mon.B - mi.Mon.T;
                                var n = new O.Crop { Left = Math.Max(0, o.X - mi.Mon.L), Top = Math.Max(0, o.Y - mi.Mon.T), Right = Math.Max(0, mi.Mon.R - (o.X + c.R)), Bottom = Math.Max(0, mi.Mon.B - (o.Y + c.B)) };
                                long vis = (long)Math.Max(0, mw - n.Left - n.Right) * Math.Max(0, mh - n.Top - n.Bottom);
                                if (mw > 0 && mh > 0 && vis * 5 > (long)mw * mh) // a small box of the game (a launcher, a message) is not the game
                                {
                                    want = true; string at = mi.Mon.L + "," + mi.Mon.T;
                                    if (at != monAt) { monAt = at; IntPtr d = MonData(FindMonitor(mi.Mon.L.ToString(), mi.Mon.T.ToString())); O.obs_source_update(monSrc, d); O.obs_data_release(d); Out("LOG game is on the screen at " + at); }
                                    if (n.Left != crop.Left || n.Top != crop.Top || n.Right != crop.Right || n.Bottom != crop.Bottom) { crop = n; O.obs_sceneitem_set_crop(monItem, ref n); }
                                }
                            }
                        }
                    }
                    if (want != on) { on = want; if (!on) monOn = false; O.obs_sceneitem_set_visible(monItem, on); monOn = on; Out("LOG game screen picture " + (on ? "on" : "off")); }
                }
                catch (Exception e) { Out("LOG game screen: " + e.Message.Replace('\n', ' ')); Thread.Sleep(1000); }
            }
        }
        // 1.3.8: when the game hook gives no picture (the game runs as administrator, an anti-cheat blocks the hook, an unusual
        // graphics mode...), the game's window is captured the Windows way instead — never a black video with only sound.
        // It sits under the hook's picture and is switched off again as soon as the hook works.
        static void SetFallback(bool on)
        {
            if (gameWinSrc == IntPtr.Zero) return;
            string w = on ? (gameWin ?? "") : "";
            IntPtr d = Data("window", w, "priority", 2L /*same exe*/, "method", 2L /*Windows capture*/, "cursor", GetI("cursor", 1) == 1, "client_area", true);
            O.obs_source_update(gameWinSrc, d); O.obs_data_release(d);
            gameFallback = on && w.Length > 0;
            Out(on ? "LOG game window capture on (until the game hook gives a picture)" : "LOG game hook works -> window capture off");
        }
        static void GameWatch()
        {
            int noPic = 0;
            while (running && gameSrc != IntPtr.Zero)
            {
                Thread.Sleep(1000);
                bool hooked = O.obs_source_get_width(gameSrc) > 0;
                if (string.IsNullOrEmpty(gameWin)) { noPic = 0; continue; }
                if (hookOff) { noPic = 0; if (!gameFallback) SetFallback(true); continue; } // 1.4.5: the window capture is the picture now
                if (hooked) { noPic = 0; if (gameFallback) SetFallback(false); continue; } // the hook's picture: the window capture rests
                if (!gameFallback && ++noPic >= 2) { noPic = 0; SetFallback(true); } // the hook lost the picture (game restarted its graphics...)
            }
        }
        // the capture card must give a picture: if none comes (the card was still busy for a moment, or it doesn't like its own
        // default mode), it is opened again, then in common modes — 1080p60, 1080p30, 720p60, 720p30 — until a picture comes.
        static void DevWatch(int fps)
        {
            long[][] modes = { null, new long[] { 1920, 1080, 60 }, new long[] { 1920, 1080, 30 }, new long[] { 1280, 720, 60 }, new long[] { 1280, 720, 30 } };
            int mode = 0, wait = 0; bool had = false;
            while (running && devSrc != IntPtr.Zero)
            {
                Thread.Sleep(1000);
                if (devOff) { wait = 0; continue; }
                uint w = O.obs_source_get_width(devSrc), h = O.obs_source_get_height(devSrc);
                if (w > 0) { if (!had) { had = true; Out("LOG capture card picture " + w + "x" + h + (mode > 0 ? " (mode " + mode + ")" : "")); } wait = 0; continue; }
                if (had) { had = false; Out("LOG capture card picture lost"); }
                if (++wait < 4) continue;
                wait = 0; mode = (mode + 1) % modes.Length; var m = modes[mode];
                IntPtr off = Data("active", false); O.obs_source_update(devSrc, off); O.obs_data_release(off);
                Thread.Sleep(400);
                IntPtr d = m == null ? Data("res_type", 0L, "active", true)
                    : Data("res_type", 1L, "resolution", m[0] + "x" + m[1], "frame_interval", 10000000L / m[2], "video_format", 0L, "active", true);
                O.obs_source_update(devSrc, d); O.obs_data_release(d);
                Out("LOG capture card no picture, opening again" + (m == null ? " (its own mode)" : " at " + m[0] + "x" + m[1] + " " + m[2] + "fps"));
            }
        }

        // the capture card is let go for a moment while the app shows its live preview (only one program can open it), then taken back
        static volatile bool devOff = false;
        static void SetDev(bool on)
        {
            if (devSrc == IntPtr.Zero) return;
            devOff = !on;
            var d = Data("active", on); O.obs_source_update(devSrc, d); O.obs_data_release(d);
            Out("LOG capture card " + (on ? "back" : "released for the preview"));
        }
        static IntPtr Data(params object[] kv)
        {
            var d = O.obs_data_create();
            for (int i = 0; i + 1 < kv.Length; i += 2)
            {
                var k = O.U((string)kv[i]); var v = kv[i + 1];
                if (v is string) O.obs_data_set_string(d, k, O.U((string)v));
                else if (v is bool) O.obs_data_set_bool(d, k, (bool)v);
                else O.obs_data_set_int(d, k, Convert.ToInt64(v));
            }
            return d;
        }

        static int Main(string[] args)
        {
            try
            {
                Smrh.OutFix.Utf8();
                foreach (var raw in File.ReadAllLines(args[0], Encoding.UTF8)) { int eq = raw.IndexOf('='); if (eq > 0) cfg[raw.Substring(0, eq).Trim()] = raw.Substring(eq + 1).Trim(); }
                new Thread(() => { try { string l; var si = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); while ((l = si.ReadLine()) != null) { if (l.Trim() == "stop") break; if (l.StartsWith("game ")) SetGame(l.Substring(5).Trim()); else if (l.StartsWith("screen ")) SetScreen(l.Substring(7).Trim()); else if (l.Trim() == "hookoff") SetHook(false); else if (l.Trim() == "hookon") SetHook(true); else if (l.Trim() == "dev off") SetDev(false); else if (l.Trim() == "dev on") SetDev(true); else if (l.StartsWith("iolow ")) IoLow(l.Substring(6).Trim()); } } catch { } running = false; }) { IsBackground = true }.Start();
                return Run();
            }
            catch (Exception e) { Out("ERROR " + e.Message.Replace('\n', ' ')); return 1; }
        }

        static int Run()
        {
            string exeDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');          // <obs>\bin\64bit
            string root = Path.GetFullPath(Path.Combine(exeDir, "..", ".."));
            try { SetProcessDpiAwarenessContext((IntPtr)(-4)); } catch { } // real pixels, like Rewynd
            SetDllDirectory(exeDir);
            Directory.SetCurrentDirectory(Path.Combine(root, "data", "libobs"));
            string cfgDir = Path.Combine(Get("work", Path.GetTempPath()), "obs-config") + "\\";
            Directory.CreateDirectory(cfgDir);
            if (!O.obs_startup(O.U("en-US"), O.U(cfgDir), IntPtr.Zero)) throw new Exception("obs_startup failed");

            var ai = new ObsAudioInfo { SamplesPerSec = 48000, Speakers = 2 };
            if (!O.obs_reset_audio(ref ai)) throw new Exception("obs_reset_audio failed");

            int fps = (int)GetI("fps", 60);
            int npics = (int)GetI("pics", 1);
            var pics = new List<string[]>(); // prefix|kind|x|y|baseW|baseH|outW|outH|mons
            for (int i = 0; i < npics; i++) pics.Add(Get("pic." + i, "s_m0|screen|0|0|1920|1080|1920|1080|").Split('|'));
            Func<string[], ObsVideoInfo> mkVi = (pp) => new ObsVideoInfo
            {
                GraphicsModule = Marshal.StringToHGlobalAnsi("libobs-d3d11"), FpsNum = (uint)fps, FpsDen = 1,
                BaseWidth = uint.Parse(pp[4]), BaseHeight = uint.Parse(pp[5]), OutputWidth = uint.Parse(pp[6]), OutputHeight = uint.Parse(pp[7]),
                OutputFormat = 2 /*NV12*/, Adapter = 0, GpuConversion = 1, Colorspace = 2 /*709*/, Range = 1 /*partial*/, ScaleType = 2 /*bicubic*/
            };
            var vi = mkVi(pics[0]);
            int vr = O.obs_reset_video(ref vi);
            if (vr != 0) throw new Exception("obs_reset_video failed " + vr);

            // load only what this PC needs: every plugin loaded costs memory for the whole session
            string gpu = Get("gpu", "auto");
            var mods = new List<string> { "win-capture", "obs-ffmpeg", "obs-outputs" };
            if (gpu == "nvenc" || gpu == "auto") mods.Add("obs-nvenc");
            if (gpu == "qsv" || gpu == "auto") mods.Add("obs-qsv11");
            if (gpu == "x264" || gpu == "auto") mods.Add("obs-x264");
            if (Get("noise", "1") == "1" && Get("audio.mic", "").Length > 0) mods.Add("obs-filters");
            if (Get("cam", "").Length > 0 || Get("device", "").Length > 0) mods.Add("win-dshow");
            foreach (var m in mods)
            {
                string bin = Path.Combine(root, "obs-plugins", "64bit", m + ".dll"), data = Path.Combine(root, "data", "obs-plugins", m) + "\\";
                if (!File.Exists(bin)) continue;
                IntPtr mod; int r = O.obs_open_module(out mod, O.U(bin), O.U(data));
                if (r == 0 && O.obs_init_module(mod)) Out("LOG module " + m); else Out("LOG module failed " + m + " " + r);
            }
            O.obs_post_load_modules();
            RegisterAudioSource();

            // ---------------- pictures: one per screen (or one window / the game / all screens side by side) ----------------
            var videos = new List<IntPtr>(); // video_t of each picture
            for (int i = 0; i < pics.Count; i++)
            {
                var pp = pics[i]; string kind = pp[1]; float bw = float.Parse(pp[4]), bh = float.Parse(pp[5]);
                IntPtr scene = O.obs_scene_create_private(O.U("Rewynd " + i));
                Func<IntPtr, float, float, float, float, IntPtr> place = (src, x, y, w, h) =>
                {
                    IntPtr it = O.obs_scene_add(scene, src); var b = new Vec2 { X = w, Y = h }; var ps = new Vec2 { X = x, Y = y };
                    O.obs_sceneitem_set_bounds_type(it, 2 /*scale inner*/); O.obs_sceneitem_set_bounds_alignment(it, 0); O.obs_sceneitem_set_bounds(it, ref b); O.obs_sceneitem_set_pos(it, ref ps); return it;
                };
                if (kind == "window")
                    place(O.obs_source_create_private(O.U("window_capture"), O.U("Window"), Data("window", Get("window", ""), "priority", 2L, "method", 2L, "cursor", GetI("cursor", 1) == 1, "client_area", true)), 0, 0, bw, bh);
                else if (kind == "device")
                {
                    // capture card (console, camera...): its picture fills the frame; its sound goes on the game track (set below)
                    devSrc = O.obs_source_create_private(O.U("dshow_input"), O.U("Capture card"), Data("video_device_id", FindDshow(Get("device", ""), true), "active", true, "res_type", 0L, "deactivate_when_not_showing", false, "audio_output_mode", 0L));
                    if (devSrc == IntPtr.Zero) Out("LOG capture card failed"); else { place(devSrc, 0, 0, bw, bh); Out("LOG capture card " + Get("device", "")); int dfps = fps; new Thread(() => DevWatch(dfps)) { IsBackground = true, Name = "card" }.Start(); new Thread(DevAudioWatch) { IsBackground = true, Name = "card sound" }.Start(); }
                }
                else if (kind == "game")
                {
                    // game only: aimed at the game's own window once Rewynd sees it (sent as "game <window>" on stdin);
                    // until then any full-screen game. Works with anti-cheat games through the signed compatibility hook.
                    // underneath: the same game's window, captured the Windows way, used only while the hook gives no picture
                    gameWinSrc = O.obs_source_create_private(O.U("window_capture"), O.U("Game window"), Data("window", "", "priority", 2L, "method", 2L, "cursor", GetI("cursor", 1) == 1, "client_area", true));
                    if (gameWinSrc != IntPtr.Zero) place(gameWinSrc, 0, 0, bw, bh);
                    // above it: the game's part of the screen, only while the game is in front and the hook gives nothing
                    monAt = pp[2] + "," + pp[3];
                    IntPtr md = MonData(FindMonitor(pp[2], pp[3], pp.Length > 9 ? int.Parse(pp[9]) : -1));
                    monSrc = O.obs_source_create_private(O.U("monitor_capture"), O.U("Game screen"), md);
                    if (monSrc != IntPtr.Zero) { IntPtr mit = place(monSrc, 0, 0, bw, bh); O.obs_sceneitem_set_visible(mit, false); monItem = mit; WatchScreen(monSrc, mit); }
                    IntPtr gs = O.obs_source_create_private(O.U("game_capture"), O.U("Game"), GameData(""));
                    place(gs, 0, 0, bw, bh);
                    string first; lock (gameLock) { gameSrc = gs; first = gamePending ?? Get("game", ""); }
                    if (first.Length > 0) SetGame(first); // the game known before the engine was ready
                    new Thread(GameWatch) { IsBackground = true }.Start();
                    if (monItem != IntPtr.Zero) new Thread(ScreenWatch) { IsBackground = true, Name = "game screen" }.Start();
                }
                else if (kind == "combined")
                {
                    float x = 0;
                    foreach (var m in pp[8].Split(','))
                    {
                        var q = m.Split(':'); if (q.Length < 4) continue;
                        float w = float.Parse(q[2]), h = float.Parse(q[3]), sw = w * bh / h;
                        IntPtr one = O.obs_source_create_private(O.U("monitor_capture"), O.U("Screen " + m), Data("monitor_id", FindMonitor(q[0], q[1], q.Length > 4 ? int.Parse(q[4]) : -1), "method", 0L, "capture_cursor", GetI("cursor", 1) == 1, "force_sdr", true));
                        WatchScreen(one, place(one, x, 0, sw, bh));
                        x += sw;
                    }
                }
                else
                {
                    IntPtr scr = O.obs_source_create_private(O.U("monitor_capture"), O.U("Screen"), Data("monitor_id", FindMonitor(pp[2], pp[3], pp.Length > 9 ? int.Parse(pp[9]) : -1), "method", 0L, "capture_cursor", GetI("cursor", 1) == 1, "force_sdr", true));
                    if (pics.Count == 1) screenSrc = scr; // only one screen recorded: it can be moved to another screen live
                    WatchScreen(scr, place(scr, 0, 0, bw, bh));
                }
                // facecam: the camera in a corner of the main picture ("cam=<device name>|<corner tl/tr/bl/br>|<size % of width>")
                string cam = Get("cam", "");
                if (i == 0 && cam.Length > 0)
                {
                    var c = cam.Split('|'); string corner = c.Length > 1 ? c[1] : "br"; float pct = c.Length > 2 ? float.Parse(c[2], System.Globalization.CultureInfo.InvariantCulture) : 24f;
                    float cw = bw * pct / 100f, chh = cw * 9f / 16f, mg = bw * 0.02f;
                    float cx = corner.EndsWith("r") ? bw - cw - mg : mg, cy = corner.StartsWith("b") ? bh - chh - mg : mg;
                    IntPtr camSrc = O.obs_source_create_private(O.U("dshow_input"), O.U("Facecam"), Data("video_device_id", FindDshow(c[0]), "active", true, "res_type", 0L, "deactivate_when_not_showing", false));
                    if (camSrc == IntPtr.Zero) Out("LOG facecam failed"); else { place(camSrc, cx, cy, cw, chh); Out("LOG facecam " + c[0]); }
                }
                if (i == 0) { O.obs_set_output_source(0, O.obs_scene_get_source(scene)); videos.Add(O.obs_get_video()); }
                else
                {
                    IntPtr view = O.obs_view_create(); O.obs_view_set_source(view, 0, O.obs_scene_get_source(scene));
                    var ovi = mkVi(pp); IntPtr v = O.obs_view_add2(view, ref ovi);
                    if (v == IntPtr.Zero) { Out("LOG second picture failed " + i); videos.Add(IntPtr.Zero); } else videos.Add(v);
                }
            }

            if (screens.Count > 0) new Thread(LostWatch) { IsBackground = true, Name = "screen back" }.Start();

            // ---------------- sound: one source per track; every packet carries its real capture time ----------------
            var tracks = new List<string>(); // after the mix
            int ch = 1;
            // per-app mode (opt-in): "apps" = every app that makes sound gets its own capture; named apps ("appsrc|<exe>") have their own
            // track, all the others share the "other sounds" track. No app is ever heard twice.
            int otherTrack = 0; float otherVol = 1f; int skipPid = 0;
            var appTrack = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
            var appSlots = new List<int>(); // tracks kept free: each goes to the next app that actually makes sound, and carries that app's real name
            foreach (var kind in new[] { "game", "voice", "mic", "app1", "app2", "app3", "app4" })
            {
                string spec = Get("audio." + kind, ""); // "<mode>|<arg>|<volume>"  mode: system|exclude|include|mic|apps|appsrc
                if (spec.Length == 0) continue;
                var p = spec.Split('|');
                if (tracks.Count >= 5) { Out("LOG audio " + kind + " skipped: 6 tracks at most"); continue; }
                tracks.Add(kind);
                int trackIdx = tracks.Count; // 1..5 (0 = mix)
                if (p[0] == "apps" || p[0] == "appsrc")
                {
                    float av = 1f; if (p.Length > 2) float.TryParse(p[2], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out av);
                    if (p[0] == "apps") { otherTrack = trackIdx; otherVol = av; if (p.Length > 1) int.TryParse(p[1], out skipPid); }
                    else if (p.Length > 1 && p[1].Length > 0) appTrack[p[1]] = trackIdx;
                    else appSlots.Add(trackIdx);
                    continue; // sources for these tracks come and go with the apps (see PerApp)
                }
                IntPtr src = O.obs_source_create_private(O.U("rewynd_audio"), O.U("audio-" + kind), IntPtr.Zero);
                O.obs_source_set_audio_mixers(src, 1u | (1u << trackIdx));
                float vol; if (p.Length > 2 && float.TryParse(p[2], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out vol)) O.obs_source_set_volume(src, vol);
                if (kind == "mic" && Get("noise", "1") == "1")
                {
                    IntPtr f = O.obs_source_create_private(O.U("noise_suppress_filter_v2"), O.U("Noise"), Data("method", "rnnoise"));
                    if (f != IntPtr.Zero) O.obs_source_filter_add(src, f);
                }
                O.obs_set_output_source((uint)ch++, src);
                StartCapture(src, p[0], p.Length > 1 ? p[1] : "", kind);
            }

            if (devSrc != IntPtr.Zero) { int gi = tracks.IndexOf("game"); O.obs_source_set_audio_mixers(devSrc, 1u | (gi >= 0 ? (1u << (gi + 1)) : 0u)); }
            if (otherTrack > 0) PerApp.Start(otherTrack, otherVol, appTrack, appSlots, skipPid, (uint)ch);

            // ---------------- encoders + the never-ending, self-cutting recording ----------------
            int kbps = (int)GetI("kbps", 16000);
            var encoders = new List<string>();
            string wanted = Get("encoder", "auto");
            if (wanted != "auto") encoders.Add(wanted);
            encoders.AddRange(gpu == "nvenc" ? new[] { "obs_nvenc_h264_tex" } : gpu == "amf" ? new[] { "h264_texture_amf" } : gpu == "qsv" ? new[] { "obs_qsv11_v2" } : gpu == "x264" ? new[] { "obs_x264" }
                : new[] { "obs_nvenc_h264_tex", "h264_texture_amf", "obs_qsv11_v2", "obs_x264" });
            string used = null;
            var aencs = new List<IntPtr>();
            for (int t = 0; t <= tracks.Count; t++)
            {
                IntPtr ae = O.obs_audio_encoder_create(O.U("ffmpeg_aac"), O.U("aac" + t), Data("bitrate", 160L), (UIntPtr)t, IntPtr.Zero);
                O.obs_encoder_set_audio(ae, O.obs_get_audio()); aencs.Add(ae);
            }
            var outputs = new List<IntPtr>();
            var muxers = Get("writer", "mp4") == "ts" ? new List<string> { "ffmpeg_muxer" } : new List<string> { "mp4_output", "ffmpeg_muxer" };
            string dir = Get("dir", Path.GetTempPath());
            for (int i = 0; i < pics.Count; i++)
            {
                if (videos[i] == IntPtr.Zero) continue;
                string prefix = pics[i][0];
                foreach (var id in used != null ? new List<string> { used } : encoders)
                {
                    // lightest settings for each GPU encoder: fastest preset, no second pass, no look-ahead, no extra quality filters.
                    // A replay buffer runs all the time, so every bit of encoder work saved here is saved for hours.
                    // 1.4.7: the chosen quality is what a busy picture gets. A quiet one (a menu, a lobby, a loading screen) takes what it
                    // needs: until now it was filled up with empty data to the same size, all of it written to the drive.
                    // HEVC / AV1 (1.3.7): the same picture in less data; profile "main" and a lower rate (kbps_fmt)
                    bool nx = id.Contains("hevc") || id.Contains("h265") || id.Contains("av1");
                    string prof = nx ? "main" : "high";
                    long kb = nx ? GetI("kbps_fmt", kbps) : kbps;
                    IntPtr settings = id.Contains("nvenc")
                        ? Data("rate_control", "VBR", "bitrate", kb, "max_bitrate", kb * 5 / 4, "keyint_sec", 2L, "preset2", "p1", "tune", "ll", "multipass", "disabled", "lookahead", false, "psycho_aq", false, "bf", 0L, "profile", prof)
                        : id.Contains("amf")
                        ? Data("rate_control", "VBR", "bitrate", kb, "keyint_sec", 2L, "preset", "speed", "usage", "lowlatency", "bf", 0L, "profile", prof)
                        : id.Contains("qsv")
                        ? Data("rate_control", "VBR", "bitrate", kb, "max_bitrate", kb * 5 / 4, "keyint_sec", 2L, "target_usage", "TU7", "latency", "ultra-low", "bframes", 0L, "profile", prof)
                        : Data("rate_control", "ABR", "bitrate", kb, "keyint_sec", 2L, "preset", "superfast", "tune", "zerolatency", "bf", 0L);
                    IntPtr ve = O.obs_video_encoder_create(O.U(id), O.U("video" + i), settings, IntPtr.Zero);
                    if (ve == IntPtr.Zero) continue;
                    O.obs_encoder_set_video(ve, videos[i]);
                    // the files are written inside this process (no extra helper process); the older external writer is only a fallback
                    IntPtr o = IntPtr.Zero; bool ok = false;
                    foreach (var mux in muxers)
                    {
                        string ext = mux == "mp4_output" ? "mp4" : "ts";
                        IntPtr od = Data("path", Path.Combine(dir, prefix + "_" + DateTime.Now.ToString("yyyyMMddHHmmss") + "." + ext), "directory", dir, "format", prefix + "_%CCYY%MM%DD%hh%mm%ss", "extension", ext,
                                         "split_file", true, "max_time_sec", 2L, "max_size_mb", 0L, "allow_spaces", false, "allow_overwrite", true);
                        o = O.obs_output_create(O.U(mux), O.U("Rewynd buffer " + i), od, IntPtr.Zero);
                        if (o == IntPtr.Zero) continue;
                        O.obs_output_set_video_encoder(o, ve);
                        for (int t = 0; t < aencs.Count; t++) O.obs_output_set_audio_encoder(o, aencs[t], (UIntPtr)t);
                        if (O.obs_output_start(o)) { ok = true; if (muxers.Count > 1) { muxers = new List<string> { mux }; Out("LOG writer " + ext); } break; }
                        Out("LOG writer " + mux + " failed: " + O.S(O.obs_output_get_last_error(o)));
                        O.obs_output_release(o); o = IntPtr.Zero;
                    }
                    if (ok) { used = id; outputs.Add(o); break; }
                    Out("LOG encoder " + id + " failed");
                    O.obs_encoder_release(ve);
                }
            }
            if (outputs.Count == 0) throw new Exception("no video encoder could start");
            Out("STARTED " + used + " pictures=" + outputs.Count + " tracks=" + string.Join(",", tracks.ToArray()));

            while (running)
            {
                Thread.Sleep(500);
                foreach (var o in outputs)
                    if (!O.obs_output_active(o)) { Out("ERROR recording stopped: " + O.S(O.obs_output_get_last_error(o))); running = false; break; }
            }
            foreach (var o in outputs) O.obs_output_stop(o);
            for (int i = 0; i < 40; i++) { bool any = false; foreach (var o in outputs) any |= O.obs_output_active(o); if (!any) break; Thread.Sleep(50); }
            Environment.Exit(0); // skip the slow full shutdown: the process ends and Windows frees everything
            return 0;
        }

        /// The screen whose "@ x,y" in OBS's list matches the one Rewynd asked for (else the first).
        // a camera / capture card by its name, as libobs knows it ("name:device path"); the name alone is not enough for many cards
        [DllImport("ole32.dll")] static extern int CoInitializeEx(IntPtr r, uint coinit);
        [DllImport("ole32.dll")] static extern void CoUninitialize();
        // Like OBS: the card is opened by its full id (name + its path in Windows) taken from the device list — a name alone is refused
        // (that gave a black picture). The list is read on a thread made ready for Windows devices (as OBS's own window is);
        // if the exact name isn't there, the nearest name, then the one capture card / the only device is used.
        // one list from the capture-card plugin ("video_device_id" or "audio_device_id"), read on a thread made ready for Windows devices
        static List<KeyValuePair<string, string>> DshowList(string prop)
        {
            var list = new List<KeyValuePair<string, string>>();
            var th = new Thread(() =>
            {
                int hr = CoInitializeEx(IntPtr.Zero, 0 /*multithreaded*/);
                try
                {
                    IntPtr props = O.obs_get_source_properties(O.U("dshow_input"));
                    if (props == IntPtr.Zero) return;
                    IntPtr p = O.obs_properties_get(props, O.U(prop));
                    if (p != IntPtr.Zero)
                    {
                        ulong n = (ulong)O.obs_property_list_item_count(p);
                        for (ulong i = 0; i < n; i++)
                        {
                            string name = O.S(O.obs_property_list_item_name(p, (UIntPtr)i)), val = O.S(O.obs_property_list_item_string(p, (UIntPtr)i));
                            if (val.Length > 0) list.Add(new KeyValuePair<string, string>(name, val));
                        }
                    }
                    O.obs_properties_destroy(props);
                }
                finally { if (hr >= 0) CoUninitialize(); }
            });
            th.Start(); th.Join(15000);
            return list;
        }

        // ---- the capture card's sound ----
        // Many cards (most USB ones) give their sound as a separate sound device ("Digital Audio Interface", "USB3. 0 capture"...),
        // not inside the video device — OBS then needs "use custom audio device". Here it is automatic: if no sound comes from the
        // card itself within a few seconds, its own sound device is used (the one the app found for it, else the best name match).
        static long devAudioPackets = 0;
        static O.AudioCapCb devAudioCb = (a, b, c, d) => Interlocked.Increment(ref devAudioPackets);
        static string devVideoName = "";
        static void DevAudioWatch()
        {
            O.obs_source_add_audio_capture_callback(devSrc, devAudioCb, IntPtr.Zero);
            for (int i = 0; i < 12 && running && (devOff || O.obs_source_get_width(devSrc) == 0); i++) Thread.Sleep(1000); // its picture first
            Thread.Sleep(3000);
            if (!running) return;
            if (Interlocked.Read(ref devAudioPackets) > 0) { Out("LOG capture card sound: from the card"); return; }
            var list = DshowList("audio_device_id");
            foreach (var d in list) Out("LOG audio device " + d.Key);
            string hint = Get("device.audio", "").Trim(), pick = null, pickName = null;
            Func<string, string> norm = (x) => System.Text.RegularExpressions.Regex.Replace(x.ToLowerInvariant(), @"[^a-z0-9]", "");
            // 1) the sound device Windows ties to the same card (found by the app)
            foreach (var d in list) if (pick == null && hint.Length > 0 && (norm(d.Key) == norm(hint) || norm(d.Key).Contains(norm(hint)) || norm(hint).Contains(norm(d.Key)))) { pick = d.Value; pickName = d.Key; }
            // 2) the most words shared with the card's name
            if (pick == null)
            {
                var stop = new HashSet<string>(new[] { "audio", "video", "usb", "device", "digital", "interface", "microphone", "mic", "line", "input", "the", "and", "for", "high", "definition" });
                Func<string, HashSet<string>> words = (x) => { var h = new HashSet<string>(); foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(x.ToLowerInvariant(), "[a-z0-9]{2,}")) if (!stop.Contains(m.Value)) h.Add(m.Value); return h; };
                var vw = words(devVideoName); int best = 0;
                foreach (var d in list) { var w = words(d.Key); w.IntersectWith(vw); if (w.Count > best) { best = w.Count; pick = d.Value; pickName = d.Key; } }
            }
            // 3) the one sound device that is clearly a capture card
            if (pick == null)
            {
                var cards = list.FindAll((d) => System.Text.RegularExpressions.Regex.IsMatch(d.Key, "digital audio interface|capture|hdmi|cam link|elgato|avermedia|live gamer|hd60|4k60|ugreen|magewell|ezcap|ripsaw|usb3", System.Text.RegularExpressions.RegexOptions.IgnoreCase));
                if (cards.Count == 1) { pick = cards[0].Value; pickName = cards[0].Key; }
            }
            if (pick == null) { Out("LOG capture card sound: none found"); return; }
            IntPtr dd = Data("use_custom_audio_device", true, "audio_device_id", pick); O.obs_source_update(devSrc, dd); O.obs_data_release(dd);
            Out("LOG capture card sound: from " + pickName);
            Thread.Sleep(4000);
            Out(Interlocked.Read(ref devAudioPackets) > 0 ? "LOG capture card sound: ok" : "LOG capture card sound: still silent");
        }

        static string FindDshow(string want, bool guess = false)
        {
            for (int attempt = 0; attempt < 4; attempt++)
            {
                var list = new List<KeyValuePair<string, string>>();
                var th = new Thread(() =>
                {
                    int hr = CoInitializeEx(IntPtr.Zero, 0 /*multithreaded*/);
                    try
                    {
                        IntPtr props = O.obs_get_source_properties(O.U("dshow_input"));
                        if (props == IntPtr.Zero) return;
                        IntPtr p = O.obs_properties_get(props, O.U("video_device_id"));
                        if (p != IntPtr.Zero)
                        {
                            ulong n = (ulong)O.obs_property_list_item_count(p);
                            for (ulong i = 0; i < n; i++)
                            {
                                string name = O.S(O.obs_property_list_item_name(p, (UIntPtr)i)), val = O.S(O.obs_property_list_item_string(p, (UIntPtr)i));
                                if (val.Length > 0) list.Add(new KeyValuePair<string, string>(name, val));
                            }
                        }
                        O.obs_properties_destroy(props);
                    }
                    finally { if (hr >= 0) CoUninitialize(); }
                });
                th.Start(); th.Join(15000);
                foreach (var d in list) Out("LOG video device " + d.Key);
                if (list.Count == 0) { Out("LOG no video devices yet"); Thread.Sleep(1500); continue; }
                string w = (want ?? "").Trim();
                Func<string, string> norm = (x) => System.Text.RegularExpressions.Regex.Replace(x.ToLowerInvariant(), @"\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$|[^a-z0-9]", "");
                string pick = null, why = "";
                foreach (var d in list) if (pick == null && string.Equals(d.Key.Trim(), w, StringComparison.OrdinalIgnoreCase)) { pick = d.Value; why = "exact"; }
                foreach (var d in list) if (pick == null && w.Length > 0 && norm(d.Key) == norm(w)) { pick = d.Value; why = "same name"; }
                foreach (var d in list) if (pick == null && w.Length > 0 && (d.Key.IndexOf(w, StringComparison.OrdinalIgnoreCase) >= 0 || w.IndexOf(d.Key, StringComparison.OrdinalIgnoreCase) >= 0)) { pick = d.Value; why = "near"; }
                if (pick == null && guess)
                {
                    var cards = list.FindAll((d) => System.Text.RegularExpressions.Regex.IsMatch(d.Key, "capture|cam link|elgato|avermedia|hdmi|usb video|game ?capture|live gamer|ripsaw|magewell|hd60|4k60|uvc|video", System.Text.RegularExpressions.RegexOptions.IgnoreCase));
                    if (cards.Count == 1) { pick = cards[0].Value; why = "the capture card"; }
                    else if (list.Count == 1) { pick = list[0].Value; why = "the only device"; }
                }
                if (pick != null) { Out("LOG capture card chosen (" + why + ")"); if (guess) { foreach (var d in list) if (d.Value == pick) devVideoName = d.Key; } return pick; }
                Out("LOG capture card not found: " + w); return w + ":";
            }
            Out("LOG no video devices"); return (want ?? "") + ":";
        }
        static string FindMonitor(string mx, string my) { return FindMonitor(mx, my, -1); }
        static string FindMonitor(string mx, string my, int idx)
        {
            IntPtr props = O.obs_get_source_properties(O.U("monitor_capture"));
            if (props == IntPtr.Zero) return "";
            IntPtr p = O.obs_properties_get(props, O.U("monitor_id"));
            string want = "@ " + mx + "," + my, first = "", found = null, byIdx = null; int k = 0;
            if (p != IntPtr.Zero)
            {
                ulong n = (ulong)O.obs_property_list_item_count(p);
                for (ulong i = 0; i < n; i++)
                {
                    string name = O.S(O.obs_property_list_item_name(p, (UIntPtr)i)), val = O.S(O.obs_property_list_item_string(p, (UIntPtr)i));
                    if (val.Length == 0 || val == "DUMMY") continue;
                    if (first.Length == 0) first = val;
                    if (k++ == idx) byIdx = val;
                    if (found == null && name.Contains(want)) found = val;
                    Out("LOG monitor " + name);
                }
            }
            O.obs_properties_destroy(props);
            return found ?? byIdx ?? first;
        }

        // ---------------- our own audio source type for libobs ----------------
        static void RegisterAudioSource()
        {
            getName = t => srcName; create = (s, src) => (IntPtr)1; destroy = d => { };
            srcId = Marshal.StringToHGlobalAnsi("rewynd_audio"); srcName = Marshal.StringToHGlobalAnsi("Rewynd audio");
            var info = new SourceInfo
            {
                Id = srcId, Type = 0, OutputFlags = 1u << 1, // OBS_SOURCE_AUDIO
                GetName = Marshal.GetFunctionPointerForDelegate(getName), Create = Marshal.GetFunctionPointerForDelegate(create), Destroy = Marshal.GetFunctionPointerForDelegate(destroy)
            };
            O.obs_register_source_s(ref info, (UIntPtr)Marshal.SizeOf(typeof(SourceInfo)));
        }

        // ---------------- per-app sound: one capture per app that has an audio session ----------------
        static class PerApp
        {
            [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr CreateToolhelp32Snapshot(uint flags, uint pid);
            [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32FirstW(IntPtr snap, ref ProcEntry e);
            [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool Process32NextW(IntPtr snap, ref ProcEntry e);
            [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

            class Live { public IntPtr Src; public uint Ch; public volatile bool Stop; public string Exe; public int Track; public long Heard; }
            static List<int> slots = new List<int>();
            static int scans; static string lastSig;
            // the app's own name as Windows shows it ("Microsoft Edge"), else its file name
            static string Label(int pid, string exe)
            {
                string label = null;
                try { using (var pr = Process.GetProcessById(pid)) { var vi = pr.MainModule.FileVersionInfo; label = vi.FileDescription; if (string.IsNullOrWhiteSpace(label)) label = vi.ProductName; } } catch { }
                if (string.IsNullOrWhiteSpace(label)) label = exe;
                label = label.Replace("|", " ").Replace("\r", " ").Replace("\n", " ").Trim();
                return label.Length > 40 ? label.Substring(0, 40) : label;
            }
            static readonly Dictionary<int, Live> live = new Dictionary<int, Live>(); // root pid -> its capture
            static readonly Stack<uint> freeCh = new Stack<uint>();
            static uint nextCh;
            const int MaxLive = 20;
            static readonly string[] PassThrough = { "rewynd", "rewynd-audio", "rewynd-record", "rewynd-voice", "qumrh", "qumrh-audio", "qumrh-record", "qumrh-voice", "whisper-server", "whisper-cli", "fxsound", "voicemeeter", "voicemeeterpro", "voicemeeter8", "voicemeeter8x64", "voicemeeterpro_x64", "voicemeeter_x64", "wavelink", "wavelinkse", "steelseriessonar", "steelseriesgg", "nahimicsvc64", "nahimicsvc32", "nahimic3", "audiodg", "equalizerapo", "peace", "boom3d", "dolbyaccess", "dtsaudioservice" };

            public static void Start(int otherTrack, float vol, Dictionary<string, int> appTrack, List<int> freeSlots, int skipPid, uint firstCh)
            {
                new Thread(ReadSessions) { IsBackground = true, Name = "sessions" }.Start();
                nextCh = firstCh; slots = freeSlots;
                Out("LOG per-app sound on: other=" + otherTrack + " apps=" + appTrack.Count);
                new Thread(() =>
                {
                    int self = Process.GetCurrentProcess().Id;
                    while (running)
                    {
                        try { Scan(otherTrack, vol, appTrack, skipPid, self); }
                        catch (Exception e) { Out("LOG per-app scan: " + e.Message); }
                        for (int i = 0; i < 15 && running; i++) Thread.Sleep(100);
                    }
                }) { IsBackground = true }.Start();
            }

            delegate bool WndEnum(IntPtr h, IntPtr p);
            [DllImport("user32.dll")] static extern bool EnumWindows(WndEnum cb, IntPtr p);
            [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, WndEnum cb, IntPtr p);
            [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
            [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
            [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
            [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
            [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
            // processes that own a visible window (Store apps: the app inside its frame)
            static List<int> WindowPids()
            {
                var pids = new List<int>();
                EnumWindows((h, p) =>
                {
                    if (!IsWindowVisible(h) || GetWindow(h, 4) != IntPtr.Zero) return true; // (windows without a title count too)
                    int pid; GetWindowThreadProcessId(h, out pid);
                    var cls = new StringBuilder(64); GetClassName(h, cls, 64);
                    if (cls.ToString() == "ApplicationFrameWindow")
                        EnumChildWindows(h, (c, q) => { int cp; GetWindowThreadProcessId(c, out cp); if (cp != pid && !pids.Contains(cp)) pids.Add(cp); return true; }, IntPtr.Zero);
                    else if (!pids.Contains(pid)) pids.Add(pid);
                    return true;
                }, IntPtr.Zero);
                return pids;
            }

            static readonly object sessLock = new object();
            static List<KeyValuePair<int, int>> sessions = new List<KeyValuePair<int, int>>();
            static DateTime sessAt = DateTime.MinValue;
            static readonly Dictionary<int, string> byName = new Dictionary<int, string>(); // negative key -> app file name (sessions without one process id)
            // "...|\Device\HarddiskVolume3\Program Files\WindowsApps\...\Microsoft.Media.Player.exe%b{...}" -> "Microsoft.Media.Player"
            static string ExeFromSessionId(string id)
            {
                if (string.IsNullOrEmpty(id)) return "";
                int end = id.IndexOf(".exe%b", StringComparison.OrdinalIgnoreCase);
                if (end < 0) return "";
                int start = id.LastIndexOf('\\', end);
                return id.Substring(start + 1, end - start - 1);
            }
            // every playback device's audio sessions: (process id, state 1 = playing). Each device's session manager is opened once and kept.
            static void ReadSessions()
            {
                var managers = new Dictionary<string, IAudioSessionManager2>();
                int round = 0;
                while (running)
                {
                    var list = new List<KeyValuePair<int, int>>();
                    try
                    {
                        var en = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
                        IMMDeviceCollection col;
                        // every playback device, hidden ones too: sound enhancers (FxSound, Nahimic...) move apps onto a device of their own that Windows hides
                        if (en.EnumAudioEndpoints(0, 0xF, out col) == 0 && col != null)
                        {
                            uint n; col.GetCount(out n);
                            for (uint d = 0; d < n; d++)
                            {
                                IMMDevice dev; if (col.Item(d, out dev) != 0 || dev == null) continue;
                                int dstate; if (dev.GetState(out dstate) != 0 || dstate == 4 /*not present*/) continue;
                                string id; if (dev.GetId(out id) != 0 || id == null) continue;
                                IAudioSessionManager2 mgr;
                                managers.Clear();
                                if (!managers.TryGetValue(id, out mgr))
                                {
                                    Guid iid = typeof(IAudioSessionManager2).GUID; object o;
                                    int hr = dev.Activate(ref iid, 23, IntPtr.Zero, out o);
                                    if (round < 2) Out("LOG per-app device " + d + " activate 0x" + hr.ToString("X"));
                                    if (hr != 0 || o == null) continue;
                                    mgr = (IAudioSessionManager2)o; managers[id] = mgr;
                                }
                                IAudioSessionEnumerator ses;
                                if (mgr.GetSessionEnumerator(out ses) != 0 || ses == null) continue;
                                int count; ses.GetCount(out count);
                                for (int i = 0; i < count; i++)
                                {
                                    object so; if (ses.GetSession(i, out so) != 0 || so == null) continue;
                                    var c2 = so as IAudioSessionControl2; if (c2 == null) continue;
                                    int state; uint pid;
                                    if (c2.GetState(out state) != 0 || state == 2 /*expired*/) continue;
                                    int phr = c2.GetProcessId(out pid);
                                    if (phr == 0 && pid != 0) { list.Add(new KeyValuePair<int, int>((int)pid, state)); continue; }
                                    // Store apps (Media Player, Netflix...) and some others answer "more than one process": the app is named in the session id instead
                                    IntPtr sid; if (c2.GetSessionIdentifier(out sid) != 0 || sid == IntPtr.Zero) continue;
                                    string text = Marshal.PtrToStringUni(sid); Marshal.FreeCoTaskMem(sid);
                                    string exe = ExeFromSessionId(text);
                                    if (exe.Length > 0) { lock (sessLock) byName[-(list.Count + 1)] = exe; list.Add(new KeyValuePair<int, int>(-(list.Count + 1), state)); }
                                }
                            }
                        }
                    }
                    catch (Exception e) { if (round < 5 || round % 100 == 0) Out("LOG per-app sessions: " + e.Message); managers.Clear(); }
                    lock (sessLock) { sessions = list; sessAt = DateTime.UtcNow; }
                    round++;
                    for (int i = 0; i < 30 && running; i++) Thread.Sleep(100); // 1.4.7: every 3 s (an app is heard by its own capture anyway)
                }
            }

            static string Bare(string exe) { exe = exe ?? ""; return exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) ? exe.Substring(0, exe.Length - 4) : exe; }

            static void Scan(int otherTrack, float vol, Dictionary<string, int> appTrack, int skipPid, int self)
            {
                // every process: its parent and its name
                var parent = new Dictionary<int, int>(); var name = new Dictionary<int, string>();
                IntPtr snap = CreateToolhelp32Snapshot(2, 0);
                if (snap != IntPtr.Zero && snap != new IntPtr(-1))
                {
                    var e = new ProcEntry(); e.dwSize = (uint)Marshal.SizeOf(typeof(ProcEntry));
                    if (Process32FirstW(snap, ref e)) { do { parent[(int)e.th32ProcessID] = (int)e.th32ParentProcessID; name[(int)e.th32ProcessID] = Bare(e.szExeFile); } while (Process32NextW(snap, ref e)); }
                    CloseHandle(snap);
                }
                if (name.Count == 0) return;
                Func<int, int> root = (pid) =>
                {
                    string n; if (!name.TryGetValue(pid, out n)) return pid;
                    for (int hop = 0; hop < 12; hop++)
                    {
                        int pp; string pn;
                        if (!parent.TryGetValue(pid, out pp) || pp == 0 || !name.TryGetValue(pp, out pn) || !string.Equals(pn, n, StringComparison.OrdinalIgnoreCase)) break;
                        pid = pp;
                    }
                    return pid;
                };
                string skipName; if (skipPid == 0 || !name.TryGetValue(skipPid, out skipName)) skipName = null;

                // apps with an audio session (read by its own thread, so a slow sound device can never stall this one)
                var wanted = new Dictionary<int, string>();
                var active = new HashSet<int>(); // apps playing sound right now
                List<KeyValuePair<int, int>> found; // (pid, state)
                lock (sessLock) found = sessions;
                foreach (var ps in found)
                {
                    int pid = ps.Key, state = ps.Value;
                    if (pid < 0)
                    { // named session: the running process with that file name
                        string want; lock (sessLock) byName.TryGetValue(pid, out want);
                        pid = 0;
                        if (want != null) foreach (var nk in name) if (string.Equals(nk.Value, want, StringComparison.OrdinalIgnoreCase)) { pid = root(nk.Key); break; }
                        if (pid == 0) continue;
                    }
                    if (pid == self) continue;
                    int r = root(pid); string rn;
                    if (!name.TryGetValue(r, out rn)) continue; // already gone
                    if (string.Equals(rn, "Rewynd", StringComparison.OrdinalIgnoreCase)) continue; // our own notice sounds stay out of clips
                    if (Array.IndexOf(PassThrough, rn.ToLowerInvariant()) >= 0) continue; // sound enhancers / mixers replay every app's sound: capturing them too would double everything
                    if (skipName != null && (r == skipPid || string.Equals(rn, skipName, StringComparison.OrdinalIgnoreCase))) continue; // voice chat has its own track
                    wanted[r] = rn;
                    if (state == 1) active.Add(r);
                }
                string sig = string.Join(",", found.ConvertAll(x => { string n2 = null; if (x.Key < 0) { lock (sessLock) byName.TryGetValue(x.Key, out n2); } else name.TryGetValue(root(x.Key), out n2); return (n2 ?? "?") + ":" + x.Value; }).ToArray());
                if (sig != lastSig) { lastSig = sig; Out("LOG per-app sessions now: " + (sig.Length > 0 ? sig : "none")); }
                // apps with a window are listened to as well: some sound enhancers (FxSound...) hide every other app's audio session
                var wps = WindowPids();
                // 1.4.7: one look at the open windows gives the same answer; asking every running program for its main window, more
                // than once every two seconds, was most of what the recording engine cost the processor
                if (scans < 3) Out("LOG per-app windows: " + wps.Count);
                foreach (int wp in wps)
                {
                    int r = root(wp); string rn;
                    if (r == self || wanted.ContainsKey(r) || !name.TryGetValue(r, out rn)) continue;
                    string lo = rn.ToLowerInvariant();
                    if (lo == "rewynd" || lo == "explorer" || lo == "applicationframehost" || lo == "textinputhost" || lo == "shellexperiencehost" || lo == "searchhost" || lo == "startmenuexperiencehost" || lo == "svchost" || lo == "nvidia overlay" || lo == "systemsettings" || lo == "windowsterminal" || lo == "conhost" || lo == "taskmgr" || lo == "lockapp" || Array.IndexOf(PassThrough, lo) >= 0) continue;
                    if (skipName != null && (r == skipPid || string.Equals(rn, skipName, StringComparison.OrdinalIgnoreCase))) continue;
                    wanted[r] = rn;
                }
                if (scans < 3 || scans % 50 == 0) Out("LOG per-app scan " + scans + ": sessions=" + found.Count + " apps=" + wanted.Count + " playing=" + active.Count + (sessAt == DateTime.MinValue ? " (sessions not read yet)" : ""));

                lock (live)
                {
                    // apps that closed: stop their capture and free the slot
                    var gone = new List<int>();
                    foreach (var kv in live) if (!name.ContainsKey(kv.Key) || kv.Value.Stop) gone.Add(kv.Key);
                    foreach (int pid in gone) { live[pid].Stop = true; live.Remove(pid); }
                    // new apps
                    foreach (var kv in wanted)
                    {
                        if (live.ContainsKey(kv.Key) || live.Count >= MaxLive) continue;
                        int track; if (!appTrack.TryGetValue(kv.Value, out track)) track = otherTrack;
                        uint ch;
                        if (freeCh.Count > 0) ch = freeCh.Pop(); else if (nextCh < 60) ch = nextCh++; else continue;
                        IntPtr src = O.obs_source_create_private(O.U("rewynd_audio"), O.U("app-" + kv.Key), IntPtr.Zero);
                        if (src == IntPtr.Zero) { freeCh.Push(ch); continue; }
                        O.obs_source_set_audio_mixers(src, 1u | (1u << track));
                        O.obs_source_set_volume(src, vol);
                        O.obs_set_output_source(ch, src);
                        var item = new Live { Src = src, Ch = ch, Exe = kv.Value, Track = track };
                        live[kv.Key] = item;
                        int pidCopy = kv.Key;
                        Out("LOG app sound + " + kv.Value + " (" + pidCopy + ") track " + track);
                        new Thread(() =>
                        {
                            try { CaptureLoop(item.Src, "include", pidCopy.ToString(), () => running && !item.Stop, () => Interlocked.Exchange(ref item.Heard, DateTime.UtcNow.Ticks)); }
                            catch (Exception e) { Out("LOG app sound " + item.Exe + ": " + e.Message); }
                            item.Stop = true; // the next scan drops it; if the app is still there it is opened again
                            if (running) { try { O.obs_set_output_source(item.Ch, IntPtr.Zero); O.obs_source_release(item.Src); } catch { } }
                            lock (live) { freeCh.Push(item.Ch); }
                            Out("LOG app sound - " + item.Exe + " (" + pidCopy + ")");
                        }) { IsBackground = true, Priority = ThreadPriority.AboveNormal }.Start();
                    }
                    // an app that is really playing sound takes the next free track (and keeps it); the track is named after the app
                    scans++;
                    long recent = DateTime.UtcNow.AddSeconds(-3).Ticks;
                    foreach (var kv in live)
                    {
                        if (kv.Value.Stop || (!active.Contains(kv.Key) && Interlocked.Read(ref kv.Value.Heard) < recent)) continue;
                        int t;
                        if (!appTrack.TryGetValue(kv.Value.Exe, out t))
                        {
                            if (slots.Count == 0) continue; // no track left: it stays in "other sounds"
                            t = slots[0]; slots.RemoveAt(0); appTrack[kv.Value.Exe] = t;
                            Out("LOG apptrack " + t + "|" + Label(kv.Key, kv.Value.Exe));
                        }
                        if (kv.Value.Track != t) { O.obs_source_set_audio_mixers(kv.Value.Src, 1u | (1u << t)); kv.Value.Track = t; }
                        if (scans % 6 == 0) Out("LOG appactive " + t);
                    }
                }
            }
        }

        static void StartCapture(IntPtr src, string mode, string arg, string kind)
        {
            new Thread(() =>
            {
                while (running)
                {
                    try { CaptureLoop(src, mode, arg); }
                    catch (Exception e) { Out("LOG audio " + kind + ": " + e.Message); }
                    for (int i = 0; i < 30 && running; i++) Thread.Sleep(100); // device gone / app closed: try again
                }
            }) { IsBackground = true, Priority = ThreadPriority.AboveNormal }.Start();
        }

        static void CaptureLoop(IntPtr src, string mode, string arg) { CaptureLoop(src, mode, arg, () => running); }
        internal static void CaptureLoop(IntPtr src, string mode, string arg, Func<bool> keep, Action heard = null)
        {
            int checkEvery = 0;
            bool lb;
            var client = Wasapi.Open(mode, arg, out lb);
            var ev = new AutoResetEvent(false);
            if (client.SetEventHandle(ev.SafeWaitHandle.DangerousGetHandle()) != 0) throw new Exception("SetEventHandle");
            object svc; Guid iid = new Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317");
            if (client.GetService(ref iid, out svc) != 0) throw new Exception("GetService");
            var cap = (IAudioCaptureClient)svc;
            if (client.Start() != 0) throw new Exception("Start");
            byte[] zeros = new byte[0];
            var pin = default(GCHandle);
            try
            {
                while (keep())
                {
                    ev.WaitOne(20);
                    uint packet;
                    while (cap.GetNextPacketSize(out packet) == 0 && packet > 0)
                    {
                        IntPtr data; uint frames, fl; ulong dev, qpc;
                        if (cap.GetBuffer(out data, out frames, out fl, out dev, out qpc) != 0) break;
                        // qpc is in 100 ns units on the same clock libobs uses (QueryPerformanceCounter): exact capture time
                        ulong ts = qpc != 0 ? qpc * 100UL : O.os_gettime_ns() - (ulong)frames * 1000000000UL / 48000UL;
                        IntPtr ptr = data;
                        if ((fl & 2) != 0) // silent packet
                        {
                            if (zeros.Length < frames * 4) { if (pin.IsAllocated) pin.Free(); zeros = new byte[frames * 4]; pin = GCHandle.Alloc(zeros, GCHandleType.Pinned); }
                            if (!pin.IsAllocated) pin = GCHandle.Alloc(zeros, GCHandleType.Pinned);
                            ptr = pin.AddrOfPinnedObject();
                        }
                        else if (heard != null && (checkEvery++ & 7) == 0)
                        { // is anything audible in this packet? (a quick look at a few samples)
                            int peak = 0; int step = Math.Max(1, (int)frames / 32);
                            for (int k = 0; k < frames; k += step) { int v = Math.Abs((int)Marshal.ReadInt16(data, k * 4)); if (v > peak) peak = v; }
                            if (peak > 160) heard();
                        }
                        var a = new SourceAudio { D0 = ptr, Frames = frames, Speakers = 2, Format = 2 /*16-bit*/, SamplesPerSec = 48000, Timestamp = ts };
                        O.obs_source_output_audio(src, ref a);
                        cap.ReleaseBuffer(frames);
                    }
                }
            }
            finally { client.Stop(); if (pin.IsAllocated) pin.Free(); }
        }
    }
}
