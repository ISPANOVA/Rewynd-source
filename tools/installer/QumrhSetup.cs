// Qumrh Setup: the installer people download from the website, in Qumrh's own look (not the plain Windows one).
// The real installer rides at the end of this file: [this program][installer][its length: 8 bytes][QUMRHPK1].
//  - run with /S (the in-app updater, UPDATE.bat): no window, the installer runs silently with the same arguments.
//  - first time on this PC: a welcome screen with an Install button, then the progress, then "Open Qumrh".
//  - an older Qumrh already here: it goes straight to "Updating Qumrh", then opens the app by itself.
// Built by tools\installer.ps1 with the csc that ships with Windows (.NET Framework 4, WPF).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using Shp = System.Windows.Shapes;
using IOPath = System.IO.Path;

static class Program
{
    [STAThread]
    static int Main(string[] args)
    {
        foreach (string a in args) if (string.Equals(a, "/S", StringComparison.OrdinalIgnoreCase)) return Core.RunSilent(args);
        if (args.Length == 2 && args[0] == "--shots") { SetupWindow.Shots(args[1]); return 0; }
        var app = new Application();
        app.ShutdownMode = ShutdownMode.OnMainWindowClose;
        var w = new SetupWindow(Opts.Parse(args));
        app.Run(w);
        return 0;
    }
}

class Installed { public string Version = ""; public string Dir = ""; public string Exe = ""; }

// what Qumrh itself asks for when it updates:
//   --update                 a full update: go straight to "Updating Qumrh" and open the app at the end
//   --apply <dir> --pid <n> --exe <Qumrh.exe> --from <v> --to <v>   a small update: copy <dir>\resources over the app
//   --lang ar|en             the app's language;  --start 0.7   where the progress bar already is (the app downloaded first)
class Opts
{
    public bool Update; public string Lang, ApplyDir, Exe, From, To; public int Pid; public double Start;
    public static Opts Parse(string[] a)
    {
        var o = new Opts();
        for (int i = 0; i < a.Length; i++)
        {
            string k = a[i], v = i + 1 < a.Length ? a[i + 1] : null;
            if (k == "--update") o.Update = true;
            else if (v == null) continue;
            else if (k == "--lang") { o.Lang = v; i++; }
            else if (k == "--apply") { o.ApplyDir = v; i++; }
            else if (k == "--exe") { o.Exe = v; i++; }
            else if (k == "--from") { o.From = v; i++; }
            else if (k == "--to") { o.To = v; i++; }
            else if (k == "--pid") { int.TryParse(v, out o.Pid); i++; }
            else if (k == "--start") { double.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out o.Start); o.Start = Math.Max(0, Math.Min(0.9, o.Start)); i++; }
        }
        return o;
    }
}

static class Core
{
    public static string SelfPath() { return Process.GetCurrentProcess().MainModule.FileName; }

    static void ReadAll(Stream s, byte[] b, int n) { int got = 0; while (got < n) { int r = s.Read(b, got, n - got); if (r <= 0) throw new Exception("short read"); got += r; } }

    // copies the real installer out of this file into the temp folder
    public static string Extract(Action<double> progress)
    {
        using (var fs = new FileStream(SelfPath(), FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            // the end of this file: [installer length][small update length]["QUMRHPK2"] (older: [installer length]["QUMRHPK1"])
            if (fs.Length < 24) throw new Exception("no installer inside");
            fs.Seek(-24, SeekOrigin.End);
            var tail = new byte[24]; ReadAll(fs, tail, 24);
            string magic = Encoding.ASCII.GetString(tail, 16, 8);
            long len, start;
            if (magic == "QUMRHPK2") { len = BitConverter.ToInt64(tail, 0); long plen = BitConverter.ToInt64(tail, 8); start = fs.Length - 24 - plen - len; }
            else if (magic == "QUMRHPK1") { len = BitConverter.ToInt64(tail, 8); start = fs.Length - 16 - len; }
            else throw new Exception("no installer inside");
            if (len <= 0 || start < 0) throw new Exception("no installer inside");
            fs.Seek(start, SeekOrigin.Begin);
            string dir = IOPath.Combine(IOPath.GetTempPath(), "qumrh-setup");
            Directory.CreateDirectory(dir);
            string outp = IOPath.Combine(dir, "Qumrh-" + BuildInfo.Version + "-" + Guid.NewGuid().ToString("N").Substring(0, 8) + ".exe");
            using (var o = new FileStream(outp, FileMode.Create, FileAccess.Write))
            {
                var buf = new byte[1 << 20]; long left = len;
                while (left > 0)
                {
                    int n = fs.Read(buf, 0, (int)Math.Min(buf.Length, left));
                    if (n <= 0) throw new Exception("installer cut short");
                    o.Write(buf, 0, n); left -= n;
                    if (progress != null) progress(1.0 - (double)left / len);
                }
            }
            return outp;
        }
    }

    public static void TryDelete(string f) { if (string.IsNullOrEmpty(f)) return; for (int i = 0; i < 10; i++) { try { if (File.Exists(f)) File.Delete(f); return; } catch { Thread.Sleep(300); } } }

    static string Quote(string a) { return a.IndexOf(' ') >= 0 && !a.StartsWith("\"") ? "\"" + a + "\"" : a; }

    public static int RunSilent(string[] args)
    {
        string f = null;
        try
        {
            f = Extract(null);
            var parts = new List<string>(); foreach (string a in args) parts.Add(Quote(a));
            var psi = new ProcessStartInfo(f, string.Join(" ", parts.ToArray())) { UseShellExecute = false };
            var p = Process.Start(psi); p.WaitForExit(); return p.ExitCode;
        }
        catch { return 1; }
        finally { TryDelete(f); }
    }

    // Qumrh (or Rewynd, its old name) as Windows lists it under installed apps
    public static Installed FindInstalled()
    {
        foreach (RegistryKey hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
        {
            try
            {
                using (RegistryKey root = hive.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
                {
                    if (root == null) continue;
                    foreach (string name in root.GetSubKeyNames())
                    {
                        using (RegistryKey k = root.OpenSubKey(name))
                        {
                            if (k == null) continue;
                            string dn = k.GetValue("DisplayName") as string;
                            if (dn == null || !(dn.StartsWith("Qumrh", StringComparison.OrdinalIgnoreCase) || dn.StartsWith("Rewynd", StringComparison.OrdinalIgnoreCase))) continue;
                            string dir = (k.GetValue("InstallLocation") as string) ?? "";
                            string icon = (k.GetValue("DisplayIcon") as string) ?? "";
                            string exe = null;
                            if (icon.Length > 0) { string p = icon.Split(',')[0].Trim().Trim('"'); if (File.Exists(p)) exe = p; }
                            if (exe == null && dir.Length > 0) foreach (string n in new[] { "Qumrh.exe", "Rewynd.exe" }) { string p = IOPath.Combine(dir, n); if (File.Exists(p)) { exe = p; break; } }
                            if (exe == null) continue;
                            if (dir.Length == 0) dir = IOPath.GetDirectoryName(exe);
                            return new Installed { Version = (k.GetValue("DisplayVersion") as string) ?? "", Dir = dir, Exe = exe };
                        }
                    }
                }
            }
            catch { }
        }
        return null;
    }

    public static int Cmp(string a, string b)
    {
        string[] x = (a ?? "").Split('.'), y = (b ?? "").Split('.');
        for (int i = 0; i < Math.Max(x.Length, y.Length); i++)
        {
            int p = 0, q = 0;
            if (i < x.Length) int.TryParse(Digits(x[i]), out p);
            if (i < y.Length) int.TryParse(Digits(y[i]), out q);
            if (p != q) return p < q ? -1 : 1;
        }
        return 0;
    }
    static string Digits(string s) { var sb = new StringBuilder(); foreach (char c in s) { if (char.IsDigit(c)) sb.Append(c); else break; } return sb.ToString(); }

    public static void CopyRetry(string from, string to)
    {
        for (int k = 0; ; k++)
        {
            try { File.Copy(from, to, true); return; }
            catch { if (k >= 12) throw; Thread.Sleep(500); }
        }
    }

    // the version Windows shows for Qumrh in Installed apps (the small update does not run the installer)
    public static void SetListedVersion(string ver)
    {
        try
        {
            using (RegistryKey root = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall"))
            {
                if (root == null) return;
                foreach (string name in root.GetSubKeyNames())
                {
                    using (RegistryKey k = root.OpenSubKey(name, true))
                    {
                        if (k == null) continue;
                        string dn = k.GetValue("DisplayName") as string;
                        if (dn != null && dn.StartsWith("Qumrh", StringComparison.OrdinalIgnoreCase)) k.SetValue("DisplayVersion", ver);
                    }
                }
            }
        }
        catch { }
    }

    // gives Qumrh a few seconds to close by itself after it handed the update over
    public static void WaitForApp(int pid, int ms)
    {
        DateTime end = DateTime.Now.AddMilliseconds(ms);
        if (pid > 0) { try { Process p = Process.GetProcessById(pid); p.WaitForExit(ms); } catch { } }
        while (DateTime.Now < end && (Process.GetProcessesByName("Qumrh").Length > 0)) Thread.Sleep(200);
    }

    public static long DirSize(string d)
    {
        long t = 0;
        try { if (!Directory.Exists(d)) return 0; foreach (string f in Directory.EnumerateFiles(d, "*", SearchOption.AllDirectories)) { try { t += new FileInfo(f).Length; } catch { } } }
        catch { }
        return t;
    }

    // the app and its helpers must not be running while their files are replaced
    public static bool CloseRunning()
    {
        bool any = false;
        foreach (string n in new[] { "Qumrh", "Rewynd", "qumrh-record", "qumrh-audio", "qumrh-voice", "rewynd-record", "rewynd-audio", "rewynd-voice" })
        {
            foreach (Process p in Process.GetProcessesByName(n)) { any = true; try { p.Kill(); p.WaitForExit(4000); } catch { } }
        }
        if (any) Thread.Sleep(800);
        return any;
    }
}

class SetupWindow : Window
{
    // ---------- look ----------
    static Color C(uint argb) { return Color.FromArgb((byte)(argb >> 24), (byte)(argb >> 16), (byte)(argb >> 8), (byte)argb); }
    static SolidColorBrush B(uint argb) { var b = new SolidColorBrush(C(argb)); b.Freeze(); return b; }
    static readonly Color Yellow = C(0xFFFFC93C);
    static readonly SolidColorBrush TextBr = B(0xFFE8E9EB), Text2 = B(0xFFA9ABB1), Muted = B(0xFF7D7F86), Gold = B(0xFFFFC93C), Line = B(0x1AFFFFFF);
    static LinearGradientBrush GoldText()
    {
        var g = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(0, 1) };
        g.GradientStops.Add(new GradientStop(C(0xFFFFD76A), 0)); g.GradientStops.Add(new GradientStop(C(0xFFE0A823), 0.55)); g.GradientStops.Add(new GradientStop(C(0xFFA8780F), 1));
        return g;
    }
    static LinearGradientBrush GoldButton()
    {
        var g = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(0, 1) };
        g.GradientStops.Add(new GradientStop(C(0xFFFFD257), 0)); g.GradientStops.Add(new GradientStop(C(0xFFE9B02A), 1));
        return g;
    }
    const string LogoPath = "F0 M232 128 V232 H128 A104 104 0 1 1 232 128 Z M76 128 L126 95 L126 161 Z M126 128 L176 95 L176 161 Z";

    FontFamily FDisplay, FSemi, FText, FMono = new FontFamily("Cascadia Mono, Consolas, Segoe UI");

    static FontFamily LoadFont(string res, string family)
    {
        try
        {
            string dir = IOPath.Combine(IOPath.GetTempPath(), "qumrh-setup", "fonts");
            Directory.CreateDirectory(dir);
            string f = IOPath.Combine(dir, res);
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(res))
            {
                if (s == null) return new FontFamily("Segoe UI");
                if (!File.Exists(f) || new FileInfo(f).Length != s.Length) { try { using (FileStream o = File.Create(f)) s.CopyTo(o); } catch { } }
            }
            return new FontFamily(new Uri(dir + "\\"), "./#" + family + ", Segoe UI");
        }
        catch { return new FontFamily("Segoe UI"); }
    }

    // ---------- words ----------
    bool ar;
    static readonly Dictionary<string, string[]> Words = new Dictionary<string, string[]>
    {
        { "t1", new[] { "Every play,", "كل لقطة في لعبك،" } },
        { "t2", new[] { "saved.", "محفوظة." } },
        { "sub", new[] { "Free game clipping for Windows. Press a key or say “Rewind” and the last moments are saved.", "تسجيل لقطات الألعاب مجانًا على ويندوز. اضغط زرًا أو قل «ريويند» وتُحفظ آخر اللحظات." } },
        { "same", new[] { "Qumrh {0} is already on this PC. Open it, or install it again if something is wrong.", "Qumrh {0} مثبّت بالفعل على هذا الجهاز. افتحه، أو ثبّته من جديد إذا كان هناك خلل." } },
        { "install", new[] { "Install", "تثبيت" } },
        { "reinstall", new[] { "Install again", "تثبيت من جديد" } },
        { "open", new[] { "Open Qumrh", "افتح Qumrh" } },
        { "note", new[] { "For your Windows account · about {0} MB · ", "لحساب ويندوز الخاص بك · حوالي {0} ميجابايت · " } },
        { "note0", new[] { "For your Windows account · ", "لحساب ويندوز الخاص بك · " } },
        { "terms", new[] { "Terms of use", "شروط الاستخدام" } },
        { "installing", new[] { "Installing Qumrh", "جاري تثبيت Qumrh" } },
        { "updating", new[] { "Updating Qumrh", "جاري تحديث Qumrh" } },
        { "st_unpack", new[] { "Preparing the files…", "تجهيز الملفات…" } },
        { "st_close", new[] { "Closing Qumrh for the update…", "إغلاق Qumrh للتحديث…" } },
        { "st_copy", new[] { "Copying the files…", "نسخ الملفات…" } },
        { "st_final", new[] { "Finishing up…", "اللمسات الأخيرة…" } },
        { "done_t", new[] { "You’re all set.", "كل شيء جاهز." } },
        { "done_u", new[] { "Qumrh is up to date.", "Qumrh مُحدَّث." } },
        { "done_s", new[] { "Press Alt+F10 in any game to save the last minute, or just say “Rewind”.", "اضغط Alt+F10 في أي لعبة لحفظ آخر دقيقة، أو قل «ريويند» فقط." } },
        { "opening", new[] { "Opening Qumrh…", "جاري فتح Qumrh…" } },
        { "err_t", new[] { "The installation didn’t finish", "لم يكتمل التثبيت" } },
        { "err_s", new[] { "Close Qumrh if it is open, then try again.", "أغلق Qumrh إن كان مفتوحًا، ثم حاول مرة أخرى." } },
        { "retry", new[] { "Try again", "حاول مرة أخرى" } },
        { "close", new[] { "Close", "إغلاق" } },
        { "tip", new[] { "TIP", "نصيحة" } },
        { "tip0", new[] { "Say “Rewind” while you play and the last moments are saved.", "قل «ريويند» أثناء اللعب وتُحفظ آخر اللحظات." } },
        { "tip1", new[] { "Send a clip as a link that plays right inside Discord.", "أرسل اللقطة كرابط يعمل مباشرة داخل Discord." } },
        { "tip2", new[] { "Turn any clip into a vertical video for TikTok, Reels and Shorts.", "حوّل أي لقطة إلى فيديو طولي لتيك توك وريلز وشورتس." } },
        { "tip3", new[] { "Every voice gets its own track: the game, your friends and your mic.", "لكل صوت مسار خاص: اللعبة وأصحابك والمايك." } },
    };
    string T(string k) { string[] v; return Words.TryGetValue(k, out v) ? v[ar ? 1 : 0] : k; }

    // ---------- state ----------
    Installed inst; bool update, busy, finished, failed;
    volatile int phase; double target, shown;
    string error = "";
    Action current;
    Border stage; Grid root; Viewbox topLogo; RotateTransform topSpin; Border langBtn, closeBtn;
    Border barFill; Grid barTrack; TextBlock pctText, statusText, tipText; int tipIdx; DateTime tipAt;
    DispatcherTimer tick;
    readonly List<Border> topButtons = new List<Border>();
    TextBlock Debug;
    Storyboard spinSb;

    static bool NoAnim;

    // pictures of every screen (tools\installer-preview.bat), without installing anything
    public static void Shots(string dir)
    {
        Directory.CreateDirectory(dir);
        NoAnim = true;
        new Application();
        foreach (string st in new[] { "welcome-en", "welcome-ar", "same-en", "progress-en", "progress-ar", "done-en", "doneu-ar", "error-en" })
        {
            try
            {
                var w = new SetupWindow(st);
                var el = (FrameworkElement)w.Content;
                w.Content = null;
                var host = new Grid { Width = 860, Height = 540, Background = B(0xFF2B2D31) };
                host.Children.Add(el);
                for (int i = 0; i < 2; i++) { host.Measure(new Size(860, 540)); host.Arrange(new Rect(0, 0, 860, 540)); host.UpdateLayout(); w.root.Clip = new RectangleGeometry(new Rect(0, 0, w.root.ActualWidth, w.root.ActualHeight), 21, 21); w.Paint(); }
                var rtb = new RenderTargetBitmap(1720, 1080, 192, 192, PixelFormats.Pbgra32);
                rtb.Render(host);
                var enc = new PngBitmapEncoder(); enc.Frames.Add(BitmapFrame.Create(rtb));
                using (FileStream f = File.Create(IOPath.Combine(dir, st + ".png"))) enc.Save(f);
            }
            catch (Exception e) { File.WriteAllText(IOPath.Combine(dir, st + ".txt"), e.ToString()); }
        }
    }


    Opts opt = new Opts();
    bool applyMode;
    double startAt;
    string Target { get { return opt.To ?? BuildInfo.Version; } }

    SetupWindow(string preview) : this(preview, null) { }
    public SetupWindow(Opts o) : this(null, o) { }

    SetupWindow(string preview, Opts o)
    {
        if (o != null) opt = o;
        applyMode = opt.ApplyDir != null && opt.Exe != null;
        startAt = opt.Start;
        ar = preview != null ? preview.EndsWith("-ar") : (opt.Lang == "ar" || opt.Lang == "en" ? opt.Lang == "ar" : CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar");
        FDisplay = LoadFont("QumrhDisplay.ttf", "Qumrh Display");
        FSemi = LoadFont("QumrhSemi.ttf", "Qumrh Semi");
        FText = LoadFont("QumrhText.ttf", "Qumrh Text");
        Title = "Qumrh Setup";
        Width = 860; Height = 540;
        WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent;
        ResizeMode = ResizeMode.CanMinimize; WindowStartupLocation = WindowStartupLocation.CenterScreen;
        UseLayoutRounding = true; TextOptions.SetTextFormattingMode(this, TextFormattingMode.Ideal);
        try
        {
            var ic = System.Drawing.Icon.ExtractAssociatedIcon(Core.SelfPath());
            Icon = System.Windows.Interop.Imaging.CreateBitmapSourceFromHIcon(ic.Handle, Int32Rect.Empty, BitmapSizeOptions.FromEmptyOptions());
        }
        catch { }
        TaskbarItemInfo = new System.Windows.Shell.TaskbarItemInfo();

        inst = preview == null ? Core.FindInstalled() : (preview.StartsWith("welcome") ? null : new Installed { Version = preview.StartsWith("same") ? BuildInfo.Version : "1.2.9" });
        update = inst != null && Core.Cmp(inst.Version, BuildInfo.Version) < 0;
        if (applyMode) { inst = new Installed { Version = opt.From ?? "", Exe = opt.Exe, Dir = IOPath.GetDirectoryName(opt.Exe) }; update = true; }
        else if (opt.Update) { if (inst == null) inst = new Installed(); update = true; }
        Content = BuildFrame();
        ApplyDirection();
        if (preview != null)
        {
            if (preview.StartsWith("progress")) { shown = 0.47; ShowProgress(); }
            else if (preview.StartsWith("done")) { update = preview.StartsWith("doneu"); ShowDone(); }
            else if (preview.StartsWith("error")) { error = "installer exit code 2"; ShowError(); }
            else ShowWelcome();
            return;
        }
        Closing += (s, e) => { if (busy) e.Cancel = true; };

        tick = new DispatcherTimer(DispatcherPriority.Render) { Interval = TimeSpan.FromMilliseconds(16) };
        tick.Tick += (s, e) => Tick();
        tick.Start();

        if (update) { current = ShowProgress; current(); Loaded += (s, e) => Delay(450, StartInstall); }
        else { current = ShowWelcome; current(); }
    }

    void Delay(int ms, Action a) { var t = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(ms) }; t.Tick += (s, e) => { t.Stop(); a(); }; t.Start(); }
    void Ui(Action a) { Dispatcher.BeginInvoke(a); }

    void ApplyDirection()
    {
        root.FlowDirection = ar ? FlowDirection.RightToLeft : FlowDirection.LeftToRight;
        ((TextBlock)langBtn.Child).Text = ar ? "English" : "العربية";
    }

    // ---------- the frame: dark card, gold glow, grain, a big slow logo, the top bar ----------
    UIElement BuildFrame()
    {
        var card = new Border
        {
            Margin = new Thickness(24), CornerRadius = new CornerRadius(22), Background = B(0xFF0A0A0C),
            BorderBrush = B(0x1FFFFFFF), BorderThickness = new Thickness(1),
            Effect = new DropShadowEffect { BlurRadius = 44, ShadowDepth = 0, Opacity = 0.65, Color = Colors.Black }
        };
        root = new Grid();
        root.SizeChanged += (s, e) => { root.Clip = new RectangleGeometry(new Rect(0, 0, root.ActualWidth, root.ActualHeight), 21, 21); };
        card.Child = root;

        var glow = new RadialGradientBrush { Center = new Point(0.22, -0.05), GradientOrigin = new Point(0.22, -0.05), RadiusX = 0.75, RadiusY = 0.9 };
        glow.GradientStops.Add(new GradientStop(C(0x30FFC93C), 0)); glow.GradientStops.Add(new GradientStop(C(0x00FFC93C), 1));
        root.Children.Add(new Shp.Rectangle { Fill = glow, IsHitTestVisible = false });

        // the logo, huge and faint, turning backwards (a rewind) very slowly
        var big = Logo(560, 0x0DFFC93C);
        big.HorizontalAlignment = HorizontalAlignment.Right; big.VerticalAlignment = VerticalAlignment.Center;
        big.Margin = new Thickness(0, 0, -170, -40); big.IsHitTestVisible = false;
        var bigSpin = new RotateTransform(0); big.RenderTransformOrigin = new Point(0.5, 0.5); big.RenderTransform = bigSpin;
        var bigAnim = new DoubleAnimation(0, -360, TimeSpan.FromSeconds(90)) { RepeatBehavior = RepeatBehavior.Forever };
        Timeline.SetDesiredFrameRate(bigAnim, 24);
        bigSpin.BeginAnimation(RotateTransform.AngleProperty, bigAnim);
        root.Children.Add(big);

        root.Children.Add(new Shp.Rectangle { Fill = Grain(), Opacity = 0.55, IsHitTestVisible = false });
        var vig = new RadialGradientBrush { RadiusX = 0.75, RadiusY = 0.85 };
        vig.GradientStops.Add(new GradientStop(C(0x00000000), 0.55)); vig.GradientStops.Add(new GradientStop(C(0x70000000), 1));
        root.Children.Add(new Shp.Rectangle { Fill = vig, IsHitTestVisible = false });

        var layout = new Grid();
        layout.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
        layout.RowDefinitions.Add(new RowDefinition { Height = new GridLength(1, GridUnitType.Star) });
        layout.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
        root.Children.Add(layout);

        // top bar
        var top = new Grid { Margin = new Thickness(28, 20, 16, 0), Background = Brushes.Transparent };
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        var brand = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
        topLogo = Logo(28, 0xFFFFC93C);
        topSpin = new RotateTransform(0); topLogo.RenderTransformOrigin = new Point(0.5, 0.5); topLogo.RenderTransform = topSpin;
        brand.Children.Add(topLogo);
        brand.Children.Add(new TextBlock { Text = "Qumrh", FontFamily = FDisplay, FontSize = 20, Foreground = TextBr, Margin = new Thickness(10, 0, 0, 2), VerticalAlignment = VerticalAlignment.Center, FlowDirection = FlowDirection.LeftToRight });
        top.Children.Add(brand);
        var ctr = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
        Grid.SetColumn(ctr, 2);
        langBtn = Chrome("العربية", false, () => { ar = !ar; ApplyDirection(); if (current != null) current(); });
        ctr.Children.Add(langBtn);
        ctr.Children.Add(Chrome("", true, () => { WindowState = WindowState.Minimized; }));
        closeBtn = Chrome("", true, () => { if (!busy) Close(); });
        ctr.Children.Add(closeBtn);
        top.Children.Add(ctr);
        layout.Children.Add(top);

        stage = new Border { Margin = new Thickness(60, 0, 60, 0), VerticalAlignment = VerticalAlignment.Center };
        Grid.SetRow(stage, 1);
        layout.Children.Add(stage);

        var foot = new Grid { Margin = new Thickness(30, 0, 30, 22) };
        if (IOPath.GetFileName(Core.SelfPath()).Equals("QumrhSetup-debug.exe", StringComparison.OrdinalIgnoreCase)) { Debug = new TextBlock { FontFamily = FMono, FontSize = 10, Foreground = Gold, HorizontalAlignment = HorizontalAlignment.Right, FlowDirection = FlowDirection.LeftToRight }; foot.Children.Add(Debug); }
        foot.Children.Add(new TextBlock { Text = "◀◀  QUMRH · v" + Target, FontFamily = FMono, FontSize = 11, Foreground = Muted, FlowDirection = FlowDirection.LeftToRight, HorizontalAlignment = HorizontalAlignment.Left });
        Grid.SetRow(foot, 2);
        layout.Children.Add(foot);

        // one place decides what a press does: a top-bar button acts at once, a big button waits for the release,
        // anywhere else the window is dragged
        PreviewMouseLeftButtonDown += (s, e) =>
        {
            // the top-bar buttons by where they are (something drawn above them must not swallow the press)
            if (Debug != null) { var sb = new StringBuilder("src=" + (e.OriginalSource == null ? "null" : e.OriginalSource.GetType().Name)); foreach (Border tb in topButtons) { Point q = e.GetPosition(tb); sb.Append(string.Format(CultureInfo.InvariantCulture, " | {0:0},{1:0} {2:0}x{3:0} v={4}", q.X, q.Y, tb.ActualWidth, tb.ActualHeight, tb.IsVisible)); } Debug.Text = sb.ToString(); }
            foreach (Border tb in topButtons)
            {
                Point pt = e.GetPosition(tb);
                if (tb.IsVisible && pt.X >= 0 && pt.Y >= 0 && pt.X < tb.ActualWidth && pt.Y < tb.ActualHeight) { e.Handled = true; ((Action)tb.Tag)(); return; }
            }
            DependencyObject d = e.OriginalSource as DependencyObject;
            while (d != null)
            {
                if (d is Hyperlink) return; // the Terms link opens on its own
                var fe = d as FrameworkElement;
                if (fe != null && fe.Tag is Action) { e.Handled = true; ((Action)fe.Tag)(); return; }
                if (fe != null && "pill".Equals(fe.Tag)) return;
                d = d is Visual ? VisualTreeHelper.GetParent(d) : LogicalTreeHelper.GetParent(d);
            }
            if (e.ButtonState == MouseButtonState.Pressed) { try { DragMove(); } catch { } }
        };
        PreviewMouseMove += (s, e) =>
        {
            bool over = false;
            foreach (Border tb in topButtons)
            {
                Point pt = e.GetPosition(tb);
                bool inside = tb.IsVisible && pt.X >= 0 && pt.Y >= 0 && pt.X < tb.ActualWidth && pt.Y < tb.ActualHeight;
                tb.Background = inside ? B(0x14FFFFFF) : B(0x00FFFFFF);
                var t = tb.Child as TextBlock; if (t != null) t.Foreground = inside ? TextBr : Text2;
                over |= inside;
            }
            Cursor = over ? Cursors.Hand : null;
        };
        return card;
    }

    Viewbox Logo(double size, uint argb)
    {
        var cv = new Canvas { Width = 256, Height = 256 };
        cv.Children.Add(new Shp.Path { Data = Geometry.Parse(LogoPath), Fill = B(argb) });
        return new Viewbox { Width = size, Height = size, Child = cv, FlowDirection = FlowDirection.LeftToRight }; // the rewind arrows never flip
    }

    static ImageBrush Grain()
    {
        int n = 128; var px = new byte[n * n * 4]; var r = new Random(7);
        for (int i = 0; i < n * n; i++) { byte v = (byte)r.Next(256); px[i * 4] = v; px[i * 4 + 1] = v; px[i * 4 + 2] = v; px[i * 4 + 3] = (byte)r.Next(0, 20); }
        var wb = new WriteableBitmap(n, n, 96, 96, PixelFormats.Bgra32, null);
        wb.WritePixels(new Int32Rect(0, 0, n, n), px, n * 4, 0);
        var ib = new ImageBrush(wb) { TileMode = TileMode.Tile, ViewportUnits = BrushMappingMode.Absolute, Viewport = new Rect(0, 0, n, n), Stretch = Stretch.None };
        ib.Freeze();
        return ib;
    }

    // small top-bar buttons: the language switch, minimise, close
    Border Chrome(string text, bool icon, Action click)
    {
        var tb = new TextBlock { Text = text, FontFamily = icon ? new FontFamily("Segoe MDL2 Assets, Segoe Fluent Icons") : FSemi, FontSize = icon ? 10 : 13, Foreground = Text2, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        var b = new Border { Height = 34, MinWidth = 34, Padding = new Thickness(icon ? 0 : 14, 0, icon ? 0 : 14, 0), CornerRadius = new CornerRadius(17), Margin = new Thickness(4, 0, 0, 0), Background = B(0x00FFFFFF), Child = tb, Cursor = Cursors.Hand };
        if (!icon) { b.BorderBrush = B(0x1FFFFFFF); b.BorderThickness = new Thickness(1.2); b.Margin = new Thickness(0, 0, 8, 0); }
        b.MouseEnter += (s, e) => { b.Background = B(0x14FFFFFF); tb.Foreground = TextBr; };
        b.MouseLeave += (s, e) => { b.Background = B(0x00FFFFFF); tb.Foreground = Text2; };
        b.Tag = click;
        topButtons.Add(b);
        return b;
    }

    Border Pill(string text, bool primary, Action click)
    {
        var tb = new TextBlock { Text = text, FontFamily = primary ? FDisplay : FSemi, FontSize = 16, Foreground = primary ? B(0xFF17120A) : TextBr, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        var b = new Border { Height = 54, MinWidth = primary ? 200 : 170, Padding = new Thickness(30, 0, 30, 0), CornerRadius = new CornerRadius(27), Child = tb, Cursor = Cursors.Hand, Margin = new Thickness(0, 0, 12, 0) };
        b.Tag = "pill";
        var sc = new ScaleTransform(1, 1); b.RenderTransformOrigin = new Point(0.5, 0.5); b.RenderTransform = sc;
        if (primary) { b.Background = GoldButton(); b.Effect = new DropShadowEffect { Color = Yellow, BlurRadius = 30, ShadowDepth = 0, Opacity = 0.3 }; }
        else { b.Background = B(0x00FFFFFF); b.BorderBrush = B(0x24FFFFFF); b.BorderThickness = new Thickness(1.5); }
        Action<double> to = (v) => { var a = new DoubleAnimation(v, TimeSpan.FromMilliseconds(180)) { EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut } }; sc.BeginAnimation(ScaleTransform.ScaleXProperty, a); sc.BeginAnimation(ScaleTransform.ScaleYProperty, a); };
        b.MouseEnter += (s, e) => { to(1.03); if (!primary) b.Background = B(0x0FFFFFFF); };
        b.MouseLeave += (s, e) => { to(1.0); if (!primary) b.Background = B(0x00FFFFFF); };
        b.MouseLeftButtonDown += (s, e) => { e.Handled = true; to(0.97); };
        b.MouseLeftButtonUp += (s, e) => { e.Handled = true; to(1.03); click(); };
        return b;
    }

    Border Chip(string text)
    {
        return new Border
        {
            HorizontalAlignment = HorizontalAlignment.Left, CornerRadius = new CornerRadius(7), Padding = new Thickness(10, 4, 10, 5),
            Background = B(0x1AFFC93C), BorderBrush = B(0x40FFC93C), BorderThickness = new Thickness(1),
            Child = new TextBlock { Text = text, FontFamily = FMono, FontSize = 12.5, Foreground = Gold, FlowDirection = FlowDirection.LeftToRight }
        };
    }

    TextBlock Heading(string a, string b, double size)
    {
        var t = new TextBlock { FontFamily = FDisplay, FontSize = ar ? size * 0.86 : size, Foreground = TextBr, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 18, 0, 0) };
        t.LineStackingStrategy = LineStackingStrategy.BlockLineHeight; t.LineHeight = (ar ? size * 0.86 : size) * (ar ? 1.42 : 1.12);
        t.Inlines.Add(new Run(a));
        if (b != null) { t.Inlines.Add(new LineBreak()); t.Inlines.Add(new Run(b) { Foreground = GoldText() }); }
        return t;
    }

    TextBlock Para(string s, double size, Brush br, double top)
    {
        return new TextBlock { Text = s, FontFamily = FText, FontSize = size, Foreground = br, TextWrapping = TextWrapping.Wrap, MaxWidth = 500, HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(0, top, 0, 0), LineHeight = size * 1.6, LineStackingStrategy = LineStackingStrategy.BlockLineHeight };
    }

    void Show(UIElement el)
    {
        if (NoAnim) { stage.Child = el; return; }
        el.Opacity = 0;
        var tr = new TranslateTransform(0, 16); el.RenderTransform = tr;
        stage.Child = el;
        var ease = new CubicEase { EasingMode = EasingMode.EaseOut };
        el.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(420)) { EasingFunction = ease });
        tr.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(16, 0, TimeSpan.FromMilliseconds(520)) { EasingFunction = ease });
    }

    // ---------- screens ----------
    void ShowWelcome()
    {
        bool same = inst != null && !update;
        var p = new StackPanel();
        p.Children.Add(Chip("◀◀  v" + BuildInfo.Version));
        p.Children.Add(Heading(T("t1"), T("t2"), 64));
        p.Children.Add(Para(same ? string.Format(T("same"), inst.Version) : T("sub"), 16.5, Text2, 14));
        var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 32, 0, 0) };
        if (same) { row.Children.Add(Pill(T("open"), true, () => Launch(false))); row.Children.Add(Pill(T("reinstall"), false, StartInstall)); }
        else row.Children.Add(Pill(T("install"), true, StartInstall));
        p.Children.Add(row);
        var note = new TextBlock { FontFamily = FText, FontSize = 12.5, Foreground = Muted, Margin = new Thickness(0, 18, 0, 0), TextWrapping = TextWrapping.Wrap };
        long mb = BuildInfo.UnpackedBytes / (1024 * 1024);
        note.Inlines.Add(new Run(mb > 0 ? string.Format(T("note"), mb) : T("note0")));
        var link = new Hyperlink(new Run(T("terms"))) { Foreground = Gold, TextDecorations = null, Cursor = Cursors.Hand };
        link.Click += (s, e) => { try { Process.Start(new ProcessStartInfo("https://rewynd.z7fxgamer.workers.dev/terms" + (ar ? "?lang=ar" : "?lang=en")) { UseShellExecute = true }); } catch { } };
        note.Inlines.Add(link);
        p.Children.Add(note);
        Show(p);
    }

    void ShowProgress()
    {
        var p = new StackPanel();
        p.Children.Add(Chip(update && inst.Version.Length > 0 ? "◀◀  " + inst.Version + "  →  " + Target : "◀◀  v" + Target));
        var head = new Grid { Margin = new Thickness(0, 0, 0, 0) };
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        var left = new StackPanel();
        left.Children.Add(Heading(T(update ? "updating" : "installing"), null, 46));
        statusText = Para(T("st_unpack"), 15.5, Text2, 8);
        left.Children.Add(statusText);
        head.Children.Add(left);
        pctText = new TextBlock { FontFamily = FDisplay, FontSize = 58, Foreground = TextBr, VerticalAlignment = VerticalAlignment.Bottom, FlowDirection = FlowDirection.LeftToRight, Margin = new Thickness(0, 0, 0, -6) };
        Grid.SetColumn(pctText, 1);
        head.Children.Add(pctText);
        p.Children.Add(head);

        barTrack = new Grid { Height = 10, Margin = new Thickness(0, 26, 0, 0) };
        barTrack.Children.Add(new Border { CornerRadius = new CornerRadius(5), Background = B(0xFF1C1D21), BorderBrush = Line, BorderThickness = new Thickness(1) });
        var fillBrush = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(1, 0) };
        fillBrush.GradientStops.Add(new GradientStop(C(0xFFE0A823), 0)); fillBrush.GradientStops.Add(new GradientStop(C(0xFFFFD76A), 1));
        barFill = new Border { CornerRadius = new CornerRadius(5), Background = fillBrush, HorizontalAlignment = HorizontalAlignment.Left, Width = 0, ClipToBounds = true, Effect = new DropShadowEffect { Color = Yellow, BlurRadius = 18, ShadowDepth = 0, Opacity = 0.55 } };
        // a soft light running along the bar while it works
        var shine = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(1, 0) };
        shine.GradientStops.Add(new GradientStop(C(0x00FFFFFF), 0)); shine.GradientStops.Add(new GradientStop(C(0x80FFFFFF), 0.5)); shine.GradientStops.Add(new GradientStop(C(0x00FFFFFF), 1));
        var sh = new Shp.Rectangle { Width = 140, Fill = shine, HorizontalAlignment = HorizontalAlignment.Left };
        var shT = new TranslateTransform(-140, 0); sh.RenderTransform = shT;
        shT.BeginAnimation(TranslateTransform.XProperty, new DoubleAnimation(-140, 760, TimeSpan.FromSeconds(1.8)) { RepeatBehavior = RepeatBehavior.Forever });
        var shWrap = new Grid(); shWrap.Children.Add(sh);
        barFill.Child = shWrap;
        barTrack.Children.Add(barFill);
        p.Children.Add(barTrack);

        var tipRow = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 26, 0, 0) };
        tipRow.Children.Add(new Border { CornerRadius = new CornerRadius(6), Padding = new Thickness(8, 2, 8, 3), Background = B(0x14FFFFFF), VerticalAlignment = VerticalAlignment.Center, Child = new TextBlock { Text = T("tip"), FontFamily = FSemi, FontSize = 11, Foreground = Text2 } });
        tipText = new TextBlock { Text = T("tip" + tipIdx), FontFamily = FText, FontSize = 13.5, Foreground = Text2, Margin = new Thickness(10, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center, TextTrimming = TextTrimming.CharacterEllipsis, MaxWidth = 600 };
        tipRow.Children.Add(tipText);
        p.Children.Add(tipRow);
        tipAt = DateTime.Now;
        Show(p);
        Paint();
    }

    void ShowDone()
    {
        var p = new StackPanel();
        var badge = new Border { Width = 64, Height = 64, CornerRadius = new CornerRadius(20), HorizontalAlignment = HorizontalAlignment.Left, Background = B(0x1AFFC93C), BorderBrush = B(0x55FFC93C), BorderThickness = new Thickness(1.2) };
        var cv = new Canvas { Width = 24, Height = 24 };
        cv.Children.Add(new Shp.Path { Data = Geometry.Parse("M5.5 12.5 L10 17 L18.5 7.5"), Stroke = Gold, StrokeThickness = 2.6, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeLineJoin = PenLineJoin.Round });
        badge.Child = new Viewbox { Width = 30, Height = 30, Child = cv, FlowDirection = FlowDirection.LeftToRight };
        p.Children.Add(badge);
        p.Children.Add(Heading(T(update ? "done_u" : "done_t"), null, 52));
        p.Children.Add(Para(update ? T("opening") : T("done_s"), 16.5, Text2, 12));
        if (!update)
        {
            var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 30, 0, 0) };
            row.Children.Add(Pill(T("open"), true, () => Launch(true)));
            p.Children.Add(row);
        }
        Show(p);
        if (NoAnim) return;
        var sc = new ScaleTransform(0.6, 0.6); badge.RenderTransformOrigin = new Point(0.5, 0.5); badge.RenderTransform = sc;
        var pop = new DoubleAnimation(0.6, 1, TimeSpan.FromMilliseconds(520)) { EasingFunction = new BackEase { EasingMode = EasingMode.EaseOut, Amplitude = 0.5 } };
        sc.BeginAnimation(ScaleTransform.ScaleXProperty, pop); sc.BeginAnimation(ScaleTransform.ScaleYProperty, pop);
        if (update && !NoAnim) Delay(1300, () => Launch(true));
    }

    void ShowError()
    {
        var p = new StackPanel();
        p.Children.Add(Chip("◀◀  ERROR"));
        p.Children.Add(Heading(T("err_t"), null, 46));
        p.Children.Add(Para(T("err_s"), 16.5, Text2, 12));
        if (error.Length > 0) { var e = Para(error, 12, Muted, 8); e.FontFamily = FMono; e.FlowDirection = FlowDirection.LeftToRight; p.Children.Add(e); }
        var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 30, 0, 0) };
        row.Children.Add(Pill(T("retry"), true, StartInstall));
        if (applyMode || opt.Update) row.Children.Add(Pill(T("open"), false, () => Launch(true))); // Qumrh is never left closed
        else row.Children.Add(Pill(T("close"), false, Close));
        p.Children.Add(row);
        Show(p);
    }

    // ---------- the work ----------
    void StartInstall()
    {
        if (busy) return;
        busy = true; finished = false; failed = false; phase = 0; target = 0.01; shown = 0; error = "";
        closeBtn.Opacity = 0.35;
        TaskbarItemInfo.ProgressState = System.Windows.Shell.TaskbarItemProgressState.Normal;
        current = ShowProgress; current();
        spinSb = null;
        var spin = new DoubleAnimation(0, -360, TimeSpan.FromSeconds(1.6)) { RepeatBehavior = RepeatBehavior.Forever };
        topSpin.BeginAnimation(RotateTransform.AngleProperty, spin);
        var th = new Thread(applyMode ? (ThreadStart)WorkApply : Work) { IsBackground = true };
        th.Start();
    }

    void SetStatus(string key) { Ui(() => { if (statusText != null) statusText.Text = T(key); }); }

    void Work()
    {
        string f = null;
        try
        {
            SetStatus("st_unpack");
            f = Core.Extract(x => { target = Math.Max(target, 0.02 + 0.10 * x); });
            target = Math.Max(target, 0.12);
            bool hadApp = Process.GetProcessesByName("Qumrh").Length + Process.GetProcessesByName("Rewynd").Length > 0;
            if (hadApp) SetStatus("st_close");
            if (opt.Update) Core.WaitForApp(opt.Pid, 8000);
            Core.CloseRunning();
            SetStatus("st_copy");
            phase = 1;
            string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var dirs = new List<string>();
            if (inst != null && inst.Dir.Length > 0) dirs.Add(inst.Dir);
            foreach (string n in new[] { "Qumrh", "qumrh", "rewynd" }) { string d = IOPath.Combine(local, "Programs", n); bool have = false; foreach (string x in dirs) if (string.Equals(x.TrimEnd('\\'), d, StringComparison.OrdinalIgnoreCase)) have = true; if (!have) dirs.Add(d); }
            Func<long> measure = () => { long m = 0; foreach (string d in dirs) m = Math.Max(m, Core.DirSize(d)); return m; };
            long startSize = measure(), unpacked = BuildInfo.UnpackedBytes;
            bool fresh = startSize < unpacked * 0.3 || unpacked == 0;
            bool dropped = fresh;
            DateTime t0 = DateTime.Now;

            var p = Process.Start(new ProcessStartInfo(f, "/S") { UseShellExecute = true });
            while (!p.WaitForExit(400))
            {
                double secs = (DateTime.Now - t0).TotalSeconds;
                double timeFrac = 1 - Math.Exp(-secs / 22.0);
                double sizeFrac = 0;
                if (unpacked > 0)
                {
                    long now = measure();
                    if (!dropped && now < startSize * 0.5) dropped = true;
                    if (dropped) sizeFrac = Math.Min(1.0, (double)now / unpacked);
                }
                double est = 0.12 + 0.84 * Math.Max(sizeFrac * 0.97, timeFrac * 0.8);
                target = Math.Max(target, Math.Min(0.96, est));
                if (sizeFrac > 0.96) SetStatus("st_final");
            }
            int code = p.ExitCode;
            if (code != 0) throw new Exception("installer exit code " + code);
            SetStatus("st_final");
            Installed now2 = Core.FindInstalled();
            if (now2 != null) inst = now2;
            target = 1.0; finished = true;
        }
        catch (Exception e) { error = e.Message; failed = true; }
        finally { Core.TryDelete(f); }
    }

    void WorkApply()
    {
        try
        {
            SetStatus("st_close");
            Core.WaitForApp(opt.Pid, 15000);
            Core.CloseRunning();
            target = Math.Max(target, 0.1);
            SetStatus("st_copy");
            string src = IOPath.Combine(opt.ApplyDir, "resources");
            string root = IOPath.GetDirectoryName(opt.Exe);
            string dst = IOPath.Combine(root, "resources");
            string[] files = Directory.GetFiles(src, "*", SearchOption.AllDirectories);
            long total = 1, done = 0;
            foreach (string f in files) total += new FileInfo(f).Length;
            foreach (string f in files)
            {
                string rel = f.Substring(src.Length).TrimStart('\\');
                string t = IOPath.Combine(dst, rel);
                Directory.CreateDirectory(IOPath.GetDirectoryName(t));
                Core.CopyRetry(f, t);
                done += new FileInfo(f).Length;
                target = Math.Max(target, 0.1 + 0.85 * done / total);
            }
            // the helpers' old names (before 1.2.4) must not be left next to the new ones
            foreach (string o in new[] { @"bin\rewynd-audio.exe", @"bin\rewynd-voice.exe", @"obs\bin\64bit\rewynd-record.exe" }) { try { File.Delete(IOPath.Combine(dst, o)); } catch { } }
            if (!string.IsNullOrEmpty(opt.To)) Core.SetListedVersion(opt.To);
            SetStatus("st_final");
            try { Directory.Delete(opt.ApplyDir, true); } catch { }
            inst = new Installed { Version = opt.To ?? "", Exe = opt.Exe, Dir = root };
            target = 1.0; finished = true;
        }
        catch (Exception e) { error = e.Message; failed = true; }
    }

    void Tick()
    {
        if (stage == null) return;
        if (busy)
        {
            shown += (target - shown) * (finished ? 0.14 : 0.06);
            if (finished && shown > 0.995) shown = 1;
            Paint();
            if ((DateTime.Now - tipAt).TotalSeconds > 4.5 && tipText != null)
            {
                tipAt = DateTime.Now; tipIdx = (tipIdx + 1) % 4;
                var t = tipText;
                var fade = new DoubleAnimation(1, 0, TimeSpan.FromMilliseconds(220));
                fade.Completed += (s, e) => { t.Text = T("tip" + tipIdx); t.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, TimeSpan.FromMilliseconds(320))); };
                t.BeginAnimation(OpacityProperty, fade);
            }
            if (finished && shown >= 1)
            {
                busy = false; closeBtn.Opacity = 1;
                topSpin.BeginAnimation(RotateTransform.AngleProperty, null);
                TaskbarItemInfo.ProgressState = System.Windows.Shell.TaskbarItemProgressState.None;
                current = ShowDone; current();
            }
            else if (failed)
            {
                busy = false; closeBtn.Opacity = 1;
                topSpin.BeginAnimation(RotateTransform.AngleProperty, null);
                TaskbarItemInfo.ProgressState = System.Windows.Shell.TaskbarItemProgressState.Error;
                current = ShowError; current();
            }
        }
    }

    void Paint()
    {
        if (pctText == null || barFill == null) return;
        double v = startAt + (1 - startAt) * shown;
        int pc = (int)Math.Round(v * 100);
        pctText.Inlines.Clear();
        pctText.Inlines.Add(new Run(pc.ToString(CultureInfo.InvariantCulture)));
        pctText.Inlines.Add(new Run("%") { Foreground = Gold, FontSize = 30 });
        double w = barTrack.ActualWidth;
        if (w > 0) barFill.Width = Math.Max(10, w * v);
        TaskbarItemInfo.ProgressValue = v;
    }

    void Launch(bool thenClose)
    {
        try
        {
            Installed i = Core.FindInstalled() ?? inst;
            string exe = i != null ? i.Exe : IOPath.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Qumrh", "Qumrh.exe");
            if (File.Exists(exe)) Process.Start(new ProcessStartInfo(exe) { UseShellExecute = true, WorkingDirectory = IOPath.GetDirectoryName(exe) });
        }
        catch { }
        Delay(250, Close);
    }
}
