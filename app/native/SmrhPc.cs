// Qumrh 1.4.7 - what Qumrh costs this PC right now, for the "PC usage" page in Help.
//   usage <pid of Qumrh> <drive letters of the replay and the clips, e.g. CD>
// One line of JSON a second while the page is open (it ends when Qumrh closes its input). One question to Windows gives every
// program's time, own memory (the number Task Manager shows) and reading / writing; the drives are asked how busy they are.
// Everything here works without administrator rights and nothing is written anywhere.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace Smrh
{
    static class PcUse
    {
        [DllImport("ntdll.dll")] static extern int NtQuerySystemInformation(int cls, IntPtr buf, int len, out int need);
        [DllImport("kernel32.dll")] static extern bool GetSystemTimes(out long idle, out long kernel, out long user);
        [DllImport("kernel32.dll")] static extern bool GlobalMemoryStatusEx(ref MemEx m);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateFileW(string n, uint access, uint share, IntPtr sec, uint disp, uint flags, IntPtr t);
        [DllImport("kernel32.dll", SetLastError = true)] static extern bool DeviceIoControl(IntPtr h, uint code, byte[] inb, int inl, byte[] outb, int outl, out int got, IntPtr ov);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
        [StructLayout(LayoutKind.Sequential)] struct MemEx { public uint len, load; public ulong total, avail, totalPage, availPage, totalVirt, availVirt, ext; }

        class Row { public int pid, ppid; public string name; public long born, cpu, mem, rd, wr; }
        class Disk { public int n; public IntPtr h; public bool hdd, known; public string letters = ""; public long rd, wr, idle, at; }

        static int size = 1 << 19;
        static Dictionary<int, Row> Snap()
        {
            var all = new Dictionary<int, Row>();
            for (int turn = 0; turn < 6; turn++)
            {
                IntPtr b = Marshal.AllocHGlobal(size); int need = 0;
                try
                {
                    int r = NtQuerySystemInformation(5, b, size, out need);
                    if (r == unchecked((int)0xC0000004)) { size = Math.Max(size * 2, need + 65536); continue; } // more programs than room: ask again with more
                    if (r != 0) return all;
                    long p = b.ToInt64();
                    while (true)
                    {
                        IntPtr q = new IntPtr(p); int next = Marshal.ReadInt32(q, 0);
                        var w = new Row();
                        w.mem = Marshal.ReadInt64(q, 8); w.born = Marshal.ReadInt64(q, 32);
                        w.cpu = Marshal.ReadInt64(q, 40) + Marshal.ReadInt64(q, 48);
                        int nl = (ushort)Marshal.ReadInt16(q, 56); IntPtr np = Marshal.ReadIntPtr(q, 64);
                        w.name = np == IntPtr.Zero ? "" : Marshal.PtrToStringUni(np, nl / 2);
                        w.pid = (int)Marshal.ReadInt64(q, 80); w.ppid = (int)Marshal.ReadInt64(q, 88);
                        w.rd = Marshal.ReadInt64(q, 232); w.wr = Marshal.ReadInt64(q, 240);
                        all[w.pid] = w;
                        if (next == 0) break; p += next;
                    }
                    return all;
                }
                finally { Marshal.FreeHGlobal(b); }
            }
            return all;
        }
        /// Qumrh and every program it started (a number used again by a newer program does not count)
        static List<Row> Tree(Dictionary<int, Row> all, int root)
        {
            var l = new List<Row>(); Row r; if (!all.TryGetValue(root, out r)) return l; l.Add(r);
            for (int i = 0; i < l.Count; i++) foreach (var x in all.Values) if (x.ppid == l[i].pid && x.pid != l[i].pid && x.born >= l[i].born && !l.Contains(x)) l.Add(x);
            return l;
        }

        static List<Disk> Disks(string letters)
        {
            var l = new List<Disk>(); var none = new IntPtr(-1);
            foreach (char c in letters.ToUpperInvariant())
            {
                if (c < 'A' || c > 'Z') continue; int got; var o = new byte[64];
                IntPtr v = CreateFileW("\\\\.\\" + c + ":", 0, 7, IntPtr.Zero, 3, 0, IntPtr.Zero); if (v == none) continue;
                bool ok = DeviceIoControl(v, 0x2D1080, null, 0, o, o.Length, out got, IntPtr.Zero); CloseHandle(v); if (!ok || got < 12) continue; // which drive this letter is on
                int n = BitConverter.ToInt32(o, 4); var have = l.Find(x => x.n == n); if (have != null) { if (have.letters.IndexOf(c) < 0) have.letters += c; continue; }
                IntPtr h = CreateFileW("\\\\.\\PhysicalDrive" + n, 0, 7, IntPtr.Zero, 3, 0, IntPtr.Zero); if (h == none) continue;
                var d = new Disk { n = n, h = h, letters = c.ToString() };
                var q = new byte[12]; BitConverter.GetBytes(7).CopyTo(q, 0); // does moving about the drive cost time: a hard disk; it does not: an SSD
                if (DeviceIoControl(h, 0x2D1400, q, q.Length, o, o.Length, out got, IntPtr.Zero) && got >= 9) { d.known = true; d.hdd = o[8] != 0; }
                l.Add(d);
            }
            return l;
        }
        static bool Ask(Disk d, out long rd, out long wr, out long idle, out long at)
        {
            rd = wr = idle = at = 0; int got; var o = new byte[128];
            if (!DeviceIoControl(d.h, 0x70020, null, 0, o, o.Length, out got, IntPtr.Zero) || got < 72) return false;
            rd = BitConverter.ToInt64(o, 0); wr = BitConverter.ToInt64(o, 8); idle = BitConverter.ToInt64(o, 32); at = BitConverter.ToInt64(o, 56); return true;
        }
        static string N(double x) { return (double.IsNaN(x) || double.IsInfinity(x) ? 0 : Math.Max(0, x)).ToString("0.##", CultureInfo.InvariantCulture); }
        static string Esc(string s) { return (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\""); }

        public static int Run(string[] args)
        {
            Smrh.OutFix.Utf8();
            int root; if (args.Length < 2 || !int.TryParse(args[1], out root)) return 2;
            new Thread(() => { try { Console.In.ReadToEnd(); } catch { } Environment.Exit(0); }) { IsBackground = true }.Start();
            var disks = Disks(args.Length > 2 ? args[2] : "C"); int cores = Environment.ProcessorCount;
            Dictionary<int, Row> was = null; long t0 = 0, i0 = 0, k0 = 0, u0 = 0;
            foreach (var d in disks) Ask(d, out d.rd, out d.wr, out d.idle, out d.at);
            var clock = System.Diagnostics.Stopwatch.StartNew();
            while (true)
            {
                var all = Snap(); var mine = Tree(all, root); if (mine.Count == 0) return 0; // Qumrh is gone
                long t = clock.ElapsedTicks, idle, kern, user; GetSystemTimes(out idle, out kern, out user);
                double s = was == null ? 0 : (t - t0) / (double)System.Diagnostics.Stopwatch.Frequency;
                if (was != null && s > 0)
                {
                    var sb = new StringBuilder("USE {\"parts\":["); bool first = true;
                    foreach (var w in mine)
                    {
                        Row o; bool had = was.TryGetValue(w.pid, out o) && o.born == w.born; // a program that just started: everything it did so far
                        double cpu = (w.cpu - (had ? o.cpu : 0)) / 1e7 / s / cores * 100;
                        sb.Append(first ? "" : ",").Append("{\"pid\":" + w.pid + ",\"n\":\"" + Esc(w.name) + "\",\"cpu\":" + N(Math.Min(100, cpu)) + ",\"mb\":" + N(w.mem / 1048576.0) + ",\"r\":" + N((w.rd - (had ? o.rd : 0)) / s) + ",\"w\":" + N((w.wr - (had ? o.wr : 0)) / s) + "}"); first = false;
                    }
                    sb.Append("],\"disks\":["); first = true;
                    foreach (var d in disks)
                    {
                        long rd, wr, id, at; if (!Ask(d, out rd, out wr, out id, out at)) continue; double q = at - d.at; if (q <= 0) continue;
                        sb.Append(first ? "" : ",").Append("{\"l\":\"" + d.letters + "\",\"kind\":\"" + (!d.known ? "" : d.hdd ? "hdd" : "ssd") + "\",\"busy\":" + N(Math.Min(100, 100 - (id - d.idle) / q * 100)) + ",\"r\":" + N((rd - d.rd) / (q / 1e7)) + ",\"w\":" + N((wr - d.wr) / (q / 1e7)) + "}"); first = false;
                        d.rd = rd; d.wr = wr; d.idle = id; d.at = at;
                    }
                    var m = new MemEx(); m.len = (uint)Marshal.SizeOf(typeof(MemEx)); GlobalMemoryStatusEx(ref m);
                    double span = (kern - k0) + (user - u0);
                    sb.Append("],\"pc\":{\"cpu\":" + N(span > 0 ? 100 - (idle - i0) / span * 100 : 0) + ",\"mb\":" + N((m.total - m.avail) / 1048576.0) + ",\"all\":" + N(m.total / 1048576.0) + ",\"cores\":" + cores + "}}");
                    Console.Out.WriteLine(sb.ToString()); Console.Out.Flush();
                }
                was = all; t0 = t; i0 = idle; k0 = kern; u0 = user;
                Thread.Sleep(1000);
            }
        }
    }
}
