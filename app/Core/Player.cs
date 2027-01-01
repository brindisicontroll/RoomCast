using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace RoomCast.Core;

public record AudioDevice(int Index, string Id, string Name)
{
    /// <summary>Formato di «snapclient -l»: "N: id", riga successiva il nome leggibile.</summary>
    public static List<AudioDevice> Parse(string text)
    {
        var list = new List<AudioDevice>();
        foreach (Match m in Regex.Matches(text.Replace("\r", ""), @"^(\d+): (.+)\n(.*)$", RegexOptions.Multiline))
        {
            var id = m.Groups[2].Value.Trim();
            var name = m.Groups[3].Value.Trim();
            list.Add(new AudioDevice(int.Parse(m.Groups[1].Value), id, name.Length > 0 ? name : id));
        }
        return list;
    }
}

/// <summary>L'audio di questo computer: un processo snapclient.</summary>
public sealed class Player : IDisposable
{
    const string Url = "https://github.com/snapcast/snapcast/releases/download/v0.31.0/snapclient_win64.zip";
    const string Sha256 = "757870a6d2060d23cede1daae52aea140bb71032da45eea6d8861aa0b06be6db";
    const string Site = "https://roomcast.brindisicontroll.eu";
    Process proc;
    readonly IntPtr job = OperatingSystem.IsWindows() ? Job.Create() : IntPtr.Zero;
    static string Folder => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RoomCast", "snapclient");
    // il pacchetto dello Store porta snapclient con sé: non scarica programmi
    static string Bundled => Path.Combine(AppContext.BaseDirectory, "snapclient", "snapclient.exe");
    static string Exe => !OperatingSystem.IsWindows() ? "snapclient" : File.Exists(Bundled) ? Bundled : Path.Combine(Folder, "snapclient.exe");

    // motore nuovo (beta chiusa): solo Windows per ora, scaricato dal sito dietro al biglietto di sblocco
    static string BetaFolder => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RoomCast", "rc-room");
    static string BetaExe => Path.Combine(BetaFolder, "rc-room.exe");

    static Task ensuringBeta;

    /// <summary>Scarica il motore beta la prima volta (serve un biglietto valido). Chiamate contemporanee condividono il download.</summary>
    public static Task EnsureBeta(string ticket)
    {
        lock (BetaFolder) return ensuringBeta is { IsCompleted: false } ? ensuringBeta : ensuringBeta = DownloadBeta(ticket);
    }

    static async Task DownloadBeta(string ticket)
    {
        if (!OperatingSystem.IsWindows() || File.Exists(BetaExe)) return;
        using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(5) };
        var data = await http.GetByteArrayAsync($"{Site}/api/beta/engine?ticket={Uri.EscapeDataString(ticket)}&what=room-windows");
        Directory.CreateDirectory(BetaFolder);
        await File.WriteAllBytesAsync(BetaExe + ".tmp", data);
        File.Move(BetaExe + ".tmp", BetaExe, true);
    }

    public bool Running => proc is { HasExited: false };
    public int? LastExit => proc is { HasExited: true } ? proc.ExitCode : null;

    static Task ensuring;

    /// <summary>Su Windows scarica snapclient ufficiale al primo uso e ne controlla l'impronta.
    /// Chiamate contemporanee condividono lo stesso download.</summary>
    public static Task Ensure()
    {
        lock (Url) return ensuring is { IsCompleted: false } ? ensuring : ensuring = Download();
    }

    static async Task Download()
    {
        if (!OperatingSystem.IsWindows() || File.Exists(Exe)) return;
        using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(5) };
        var data = await http.GetByteArrayAsync(Url);
        if (!Convert.ToHexString(SHA256.HashData(data)).Equals(Sha256, StringComparison.OrdinalIgnoreCase))
            throw new IOException("snapclient: file scaricato non valido");
        Directory.CreateDirectory(Folder);
        using var zip = new ZipArchive(new MemoryStream(data));
        // l'exe per ultimo: se l'estrazione si interrompe, al prossimo avvio si ripete
        foreach (var pass in new[] { false, true })
            foreach (var e in zip.Entries)
                if (e.Name.Length > 0 && e.Name.Equals("snapclient.exe", StringComparison.OrdinalIgnoreCase) == pass)
                    e.ExtractToFile(Path.Combine(Folder, e.Name), true);
    }

    static ProcessStartInfo Info(string exe, string args) => new(exe, args)
    {
        UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true,
        StandardOutputEncoding = Encoding.UTF8
    };

    public static async Task<List<AudioDevice>> Devices()
    {
        await Ensure();
        using var p = Process.Start(Info(Exe, "-l"));
        var text = await p.StandardOutput.ReadToEndAsync();
        await p.WaitForExitAsync();
        return AudioDevice.Parse(text);
    }

    public bool UsingBeta { get; private set; }
    /// <summary>L'ultima riga non vuota scritta dal processo su stderr, per capire perché si è fermato.</summary>
    public string LastError { get; private set; } = "";

    /// <summary>beta: usa il motore nuovo (rc-room) invece di snapclient; il dispositivo si sceglie solo con snapclient.</summary>
    public void Start(string host, int? device, bool beta = false)
    {
        Stop();
        if (!Regex.IsMatch(host, @"^[A-Za-z0-9.\-]{1,100}$")) throw new ArgumentException("indirizzo non valido");
        UsingBeta = beta && OperatingSystem.IsWindows();
        LastError = "";
        var p = Process.Start(UsingBeta ? Info(BetaExe, "--server " + host + " --output audio")
            : Info(Exe, "--host " + host + (device is { } d ? " -s " + d : "")));
        p.OutputDataReceived += (_, _) => { };
        p.ErrorDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) LastError = e.Data; };
        p.BeginOutputReadLine();
        p.BeginErrorReadLine();
        if (OperatingSystem.IsWindows()) Job.Add(job, p);
        proc = p;
    }

    public void Stop()
    {
        try { if (Running) { proc.Kill(); proc.WaitForExit(3000); } } catch { }
        proc?.Dispose();
        proc = null;
    }

    public void Dispose() => Stop();

    /// <summary>Job object di Windows: se l'app viene chiusa di forza, anche snapclient si ferma.</summary>
    static class Job
    {
        [StructLayout(LayoutKind.Sequential)]
        struct Basic { public long A, B; public uint LimitFlags; public UIntPtr Min, Max; public uint Active; public UIntPtr Affinity; public uint Priority, Scheduling; }
        [StructLayout(LayoutKind.Sequential)]
        struct Io { public ulong A, B, C, D, E, F; }
        [StructLayout(LayoutKind.Sequential)]
        struct Extended { public Basic Basic; public Io Io; public UIntPtr A, B, C, D; }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a, string name);
        [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int cls, ref Extended info, int len);
        [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);

        public static IntPtr Create()
        {
            var j = CreateJobObject(IntPtr.Zero, null);
            var info = new Extended();
            info.Basic.LimitFlags = 0x2000; // KILL_ON_JOB_CLOSE
            SetInformationJobObject(j, 9, ref info, Marshal.SizeOf<Extended>());
            return j;
        }
        public static void Add(IntPtr j, Process p) { try { AssignProcessToJobObject(j, p.Handle); } catch { } }
    }
}
