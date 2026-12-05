// Rewynd — minimal WASAPI interop (C# 5 / .NET Framework 4, compiled with the csc.exe that ships with Windows)
// Captures: default speakers loopback, a microphone, or a single process tree (include / exclude) via
// Windows 10 2004+ "application loopback" (VAD\Process_Loopback). Output is always 48 kHz, stereo, s16le.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

[assembly: System.Reflection.AssemblyTitle("Qumrh")]
[assembly: System.Reflection.AssemblyProduct("Qumrh")]
[assembly: System.Reflection.AssemblyCompany("Qumrh")]

namespace Smrh
{
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devices);
        [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
        [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice device);
        [PreserveSig] int RegisterEndpointNotificationCallback(IntPtr client);
        [PreserveSig] int UnregisterEndpointNotificationCallback(IntPtr client);
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class MMDeviceEnumeratorCom { }

    [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceCollection
    {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int Item(uint index, out IMMDevice device);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
        [PreserveSig] int OpenPropertyStore(int access, out IPropertyStore store);
        [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
        [PreserveSig] int GetState(out int state);
    }

    [StructLayout(LayoutKind.Sequential)]
    struct PROPERTYKEY { public Guid fmtid; public int pid; }

    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct PROPVARIANT_PTR { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr p; }

    [StructLayout(LayoutKind.Explicit, Size = 24)]
    struct PROPVARIANT_BLOB { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public uint cbSize; [FieldOffset(16)] public IntPtr pBlobData; }

    [ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        [PreserveSig] int GetCount(out uint count);
        [PreserveSig] int GetAt(uint index, out PROPERTYKEY key);
        [PreserveSig] int GetValue(ref PROPERTYKEY key, out PROPVARIANT_PTR value);
        [PreserveSig] int SetValue(ref PROPERTYKEY key, ref PROPVARIANT_PTR value);
        [PreserveSig] int Commit();
    }

    [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient
    {
        [PreserveSig] int Initialize(int shareMode, uint streamFlags, long bufferDuration, long periodicity, IntPtr format, IntPtr sessionGuid);
        [PreserveSig] int GetBufferSize(out uint frames);
        [PreserveSig] int GetStreamLatency(out long latency);
        [PreserveSig] int GetCurrentPadding(out uint padding);
        [PreserveSig] int IsFormatSupported(int shareMode, IntPtr format, out IntPtr closest);
        [PreserveSig] int GetMixFormat(out IntPtr format);
        [PreserveSig] int GetDevicePeriod(out long def, out long min);
        [PreserveSig] int Start();
        [PreserveSig] int Stop();
        [PreserveSig] int Reset();
        [PreserveSig] int SetEventHandle(IntPtr handle);
        [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object service);
    }

    [ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCaptureClient
    {
        [PreserveSig] int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong devPos, out ulong qpcPos);
        [PreserveSig] int ReleaseBuffer(uint frames);
        [PreserveSig] int GetNextPacketSize(out uint frames);
    }

    [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceAsyncOperation
    {
        [PreserveSig] int GetActivateResult(out int activateResult, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    }

    [ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceCompletionHandler
    {
        [PreserveSig] int ActivateCompleted(IActivateAudioInterfaceAsyncOperation op);
    }

    [ComImport, Guid("94ea2b94-e9cc-49e0-c0ff-ee64ca8f5b90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAgileObject { }

    [ComVisible(true), ClassInterface(ClassInterfaceType.None)]
    class ActivationHandler : IActivateAudioInterfaceCompletionHandler, IAgileObject
    {
        public readonly ManualResetEvent Done = new ManualResetEvent(false);
        public int Hr = -1; public object Iface;
        public int ActivateCompleted(IActivateAudioInterfaceAsyncOperation op)
        {
            int hr; object o;
            op.GetActivateResult(out hr, out o);
            Hr = hr; Iface = o; Done.Set();
            return 0;
        }
    }

    static class Wasapi
    {
        public const int SampleRate = 48000, Channels = 2, Bits = 16, BlockAlign = 4;
        const uint LOOPBACK = 0x00020000, EVENTCALLBACK = 0x00040000, AUTOCONVERTPCM = 0x80000000, SRC_DEFAULT_QUALITY = 0x08000000;
        const int CLSCTX_ALL = 23;
        static Guid IID_IAudioClient = new Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2");
        static Guid IID_IAudioCaptureClient = new Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317");

        [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = true)]
        static extern int ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string path, ref Guid riid, IntPtr activationParams,
            IActivateAudioInterfaceCompletionHandler handler, out IActivateAudioInterfaceAsyncOperation op);

        static IntPtr MakeFormat()
        {
            // WAVEFORMATEX: tag(2) ch(2) rate(4) avgBytes(4) blockAlign(2) bits(2) cbSize(2) = 18 bytes
            IntPtr p = Marshal.AllocHGlobal(20);
            byte[] b = new byte[20];
            BitConverter.GetBytes((ushort)1).CopyTo(b, 0);
            BitConverter.GetBytes((ushort)Channels).CopyTo(b, 2);
            BitConverter.GetBytes((uint)SampleRate).CopyTo(b, 4);
            BitConverter.GetBytes((uint)(SampleRate * BlockAlign)).CopyTo(b, 8);
            BitConverter.GetBytes((ushort)BlockAlign).CopyTo(b, 12);
            BitConverter.GetBytes((ushort)Bits).CopyTo(b, 14);
            BitConverter.GetBytes((ushort)0).CopyTo(b, 16);
            Marshal.Copy(b, 0, p, 20);
            return p;
        }

        static IMMDeviceEnumerator Enumerator() { return (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom()); }

        public static string ListDevices(int flow)
        {
            var en = Enumerator();
            IMMDeviceCollection col; en.EnumAudioEndpoints(flow, 1, out col);
            uint n; col.GetCount(out n);
            var sb = new System.Text.StringBuilder("[");
            var key = new PROPERTYKEY { fmtid = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 };
            for (uint i = 0; i < n; i++)
            {
                IMMDevice d; col.Item(i, out d);
                string id; d.GetId(out id);
                string name = id;
                IPropertyStore ps;
                if (d.OpenPropertyStore(0, out ps) == 0)
                {
                    PROPVARIANT_PTR v;
                    if (ps.GetValue(ref key, out v) == 0 && v.p != IntPtr.Zero) name = Marshal.PtrToStringUni(v.p);
                }
                if (i > 0) sb.Append(",");
                sb.Append("{\"id\":\"" + Esc(id) + "\",\"name\":\"" + Esc(name) + "\"}");
            }
            return sb.Append("]").ToString();
        }

        static string Esc(string s) { return s.Replace("\\", "\\\\").Replace("\"", "\\\""); }

        /// mode: "system" | "mic" | "include" | "exclude"
        public static IAudioClient Open(string mode, string arg, out bool isLoopback)
        {
            isLoopback = mode != "mic";
            IAudioClient client;
            if (mode == "include" || mode == "exclude")
            {
                // AUDIOCLIENT_ACTIVATION_PARAMS { type=1 (process loopback), { pid, mode } }
                IntPtr ap = Marshal.AllocHGlobal(12);
                Marshal.WriteInt32(ap, 0, 1);
                Marshal.WriteInt32(ap, 4, int.Parse(arg));
                Marshal.WriteInt32(ap, 8, mode == "include" ? 0 : 1);
                var pv = new PROPVARIANT_BLOB { vt = 65 /*VT_BLOB*/, cbSize = 12, pBlobData = ap };
                IntPtr ppv = Marshal.AllocHGlobal(24);
                Marshal.StructureToPtr(pv, ppv, false);
                var h = new ActivationHandler();
                IActivateAudioInterfaceAsyncOperation op;
                Guid iid = IID_IAudioClient;
                int hr = ActivateAudioInterfaceAsync("VAD\\Process_Loopback", ref iid, ppv, h, out op);
                if (hr != 0) throw new Exception("ActivateAudioInterfaceAsync 0x" + hr.ToString("X"));
                if (!h.Done.WaitOne(5000)) throw new Exception("activation timeout");
                if (h.Hr != 0) throw new Exception("activation failed 0x" + h.Hr.ToString("X"));
                client = (IAudioClient)h.Iface;
            }
            else
            {
                var en = Enumerator();
                IMMDevice dev;
                int flow = mode == "mic" ? 1 : 0;
                if (mode != "mic")
                {
                    Check(en.GetDefaultAudioEndpoint(flow, 0, out dev), "GetDefaultAudioEndpoint");
                    client = Init(dev, true);
                    return client;
                }
                // microphone: the chosen one, else the default, else the "communications" default, else ANY working mic (laptop built-in mics too)
                var tries = new System.Collections.Generic.List<IMMDevice>();
                bool wanted = !string.IsNullOrEmpty(arg) && arg != "default", found = false;
                if (wanted && en.GetDevice(arg, out dev) == 0) { tries.Add(dev); found = true; }
                if (en.GetDefaultAudioEndpoint(1, 0, out dev) == 0) tries.Add(dev);
                if (en.GetDefaultAudioEndpoint(1, 2, out dev) == 0) tries.Add(dev);
                IMMDeviceCollection col;
                if (en.EnumAudioEndpoints(1, 1, out col) == 0) { uint n; col.GetCount(out n); for (uint i = 0; i < n; i++) { IMMDevice d; if (col.Item(i, out d) == 0) tries.Add(d); } }
                Exception last = new Exception("no microphone found");
                for (int i = 0; i < tries.Count; i++)
                {
                    try
                    {
                        var c = Init(tries[i], false);
                        // the chosen mic isn't there (yet) or wouldn't open: say so, so the app can try it again later
                        if (wanted && !(found && i == 0)) Console.Error.WriteLine("MICFALLBACK " + (found ? "busy" : "missing"));
                        return c;
                    }
                    catch (Exception e) { last = e; }
                }
                throw last;
            }
            uint flags = EVENTCALLBACK | AUTOCONVERTPCM | SRC_DEFAULT_QUALITY | (isLoopback ? LOOPBACK : 0);
            Check(client.Initialize(0, flags, 2000000, 0, MakeFormat(), IntPtr.Zero), "Initialize");
            return client;
        }

        static IAudioClient Init(IMMDevice dev, bool loopback)
        {
            object o; Guid iid = IID_IAudioClient;
            Check(dev.Activate(ref iid, CLSCTX_ALL, IntPtr.Zero, out o), "Activate");
            var client = (IAudioClient)o;
            uint flags = EVENTCALLBACK | AUTOCONVERTPCM | SRC_DEFAULT_QUALITY | (loopback ? LOOPBACK : 0);
            Check(client.Initialize(0, flags, 2000000, 0, MakeFormat(), IntPtr.Zero), "Initialize");
            return client;
        }

        static void Check(int hr, string what) { if (hr != 0) throw new Exception(what + " failed 0x" + hr.ToString("X")); }

        // ---- one shared clock for every sound source (and for Rewynd): sample 0 of every track = the same wall-clock instant T0 ----
        [DllImport("kernel32.dll")] static extern void GetSystemTimePreciseAsFileTime(out long ft);
        public static long T0 = 0; // unix ms; 0 = start when pumping starts
        public static double NowMs() { long ft; GetSystemTimePreciseAsFileTime(out ft); return (ft - 116444736000000000L) / 10000.0; }
        public static double Elapsed(double startMs) { return (NowMs() - startMs) / 1000.0; }
        public static double StartMs() { if (T0 > 0) { while (NowMs() < T0) Thread.Sleep(1); return T0; } return NowMs(); }

        /// Pumps audio in real time on the shared clock: sample n of the output = T0 + n/48000 s.
        /// Quiet sources get silence, a device clock that runs fast is trimmed, so the track never drifts from the picture.
        public static void Pump(IAudioClient client, Action<byte[], int> sink, Func<bool> keepGoing)
        {
            var ev = new AutoResetEvent(false);
            Check(client.SetEventHandle(ev.SafeWaitHandle.DangerousGetHandle()), "SetEventHandle");
            object svc; Guid iid = IID_IAudioCaptureClient;
            Check(client.GetService(ref iid, out svc), "GetService");
            var cap = (IAudioCaptureClient)svc;
            Check(client.Start(), "Start");
            // anything captured before T0 is thrown away
            if (T0 > 0) while (NowMs() < T0) { ev.WaitOne(5); uint pk; while (cap.GetNextPacketSize(out pk) == 0 && pk > 0) { IntPtr d; uint fr, f0; ulong a0, b0; if (cap.GetBuffer(out d, out fr, out f0, out a0, out b0) != 0) break; cap.ReleaseBuffer(fr); } }
            double start = T0 > 0 ? T0 : NowMs();
            long written = 0; // frames
            byte[] buf = new byte[SampleRate * BlockAlign];
            byte[] zeros = new byte[SampleRate * BlockAlign / 10];
            while (keepGoing())
            {
                ev.WaitOne(10);
                uint packet;
                while (cap.GetNextPacketSize(out packet) == 0 && packet > 0)
                {
                    IntPtr data; uint frames, fl; ulong a, b;
                    if (cap.GetBuffer(out data, out frames, out fl, out a, out b) != 0) break;
                    int bytes = (int)frames * BlockAlign;
                    if (bytes > buf.Length) buf = new byte[bytes];
                    if ((fl & 2) != 0) Array.Clear(buf, 0, bytes); else Marshal.Copy(data, buf, 0, bytes);
                    cap.ReleaseBuffer(frames);
                    long expectedNow = (long)(Elapsed(start) * SampleRate);
                    long ahead = written + frames - expectedNow;
                    int keep = (int)frames;
                    if (ahead > SampleRate / 50) keep = (int)Math.Max(0, frames - (ahead - SampleRate / 200)); // device clock too fast: drop the excess
                    if (keep > 0) { sink(buf, keep * BlockAlign); written += keep; }
                }
                long expected = (long)(Elapsed(start) * SampleRate);
                long behind = expected - written;
                if (behind > SampleRate / 25) // > 40 ms of nothing => fill with silence up to 10 ms behind
                {
                    long fill = behind - SampleRate / 100;
                    while (fill > 0)
                    {
                        int f = (int)Math.Min(fill, zeros.Length / BlockAlign);
                        sink(zeros, f * BlockAlign);
                        fill -= f; written += f;
                    }
                }
            }
            client.Stop();
        }
    }
}

namespace Smrh
{
    // These helpers are built without a console window, so the text output is set up by hand (UTF-8, flushed at once).
    public static class OutFix
    {
        public static void Utf8()
        {
            try { var o = new System.IO.StreamWriter(Console.OpenStandardOutput(), new System.Text.UTF8Encoding(false)); o.AutoFlush = true; Console.SetOut(o); } catch { }
        }
    }
}
