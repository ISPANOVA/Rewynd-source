// A pretend game for testing Qumrh's game detection: a full-screen window that stays open N seconds,
// then (optionally) starts the next program, the way a game's loading screen hands over to the game.
// usage: QTxxx.exe <seconds> [next.exe] [next seconds]
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
[assembly: AssemblyTitle("Qumrh Test Game")]
[assembly: AssemblyProduct("Qumrh Test Game")]
static class P
{
    [STAThread]
    static void Main(string[] a)
    {
        int secs = a.Length > 0 ? int.Parse(a[0]) : 30;
        string next = a.Length > 1 ? a[1] : null, nextSecs = a.Length > 2 ? a[2] : "60";
        string me = Path.GetFileNameWithoutExtension(Application.ExecutablePath);
        var f = new Form { FormBorderStyle = FormBorderStyle.None, WindowState = FormWindowState.Maximized, BackColor = Color.FromArgb(18, 22, 40), TopMost = true, Text = "Qumrh Test Game", ShowInTaskbar = true };
        var l = new Label { Dock = DockStyle.Fill, ForeColor = Color.White, Font = new Font("Segoe UI", 40, FontStyle.Bold), TextAlign = ContentAlignment.MiddleCenter };
        f.Controls.Add(l);
        var start = DateTime.Now; var t = new Timer { Interval = 250 };
        t.Tick += (s, e) => {
            int left = secs - (int)(DateTime.Now - start).TotalSeconds;
            l.Text = me + "\n" + (next != null ? "loading screen" : "playing") + "\n" + Math.Max(0, left) + " s";
            if (left <= 0) {
                t.Stop();
                if (next != null) Process.Start(Path.Combine(Path.GetDirectoryName(Application.ExecutablePath), next), nextSecs);
                f.Close();
            }
        };
        f.Shown += (s, e) => { f.Activate(); t.Start(); };
        Application.Run(f);
    }
}
