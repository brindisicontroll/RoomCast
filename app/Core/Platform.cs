using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace RoomCast.Core;

public static class Secret
{
    public static string Protect(string s)
    {
        if (!OperatingSystem.IsWindows() || s.Length == 0) return s;
        return Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(s), null, DataProtectionScope.CurrentUser));
    }
    public static string Reveal(string s)
    {
        if (!OperatingSystem.IsWindows() || s.Length == 0) return s;
        try { return Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(s), null, DataProtectionScope.CurrentUser)); }
        catch { return ""; }
    }
}

/// <summary>Installazione per il solo utente corrente, avvio automatico e disinstallazione (Windows).</summary>
[SupportedOSPlatform("windows")]
public static class Install
{
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    const string UninstallRoot = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\";
    public static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "RoomCast");
    public static readonly string Exe = Path.Combine(Folder, "RoomCast.exe");
    static string Link(Environment.SpecialFolder f, string name) => Path.Combine(Environment.GetFolderPath(f), name + ".lnk");

    public static bool Exists => File.Exists(Exe);
    public static bool DesktopShortcut => File.Exists(Link(Environment.SpecialFolder.DesktopDirectory, "RoomCast"));

    /// <summary>La prima app («Multi-room»): se resta, partono due snapclient.</summary>
    public static bool OldAppPresent
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(UninstallRoot + "MultiRoom"); return k != null; }
    }

    public static bool Autostart
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(RunKey); return k?.GetValue("RoomCast") != null; }
        set
        {
            using var k = Registry.CurrentUser.CreateSubKey(RunKey);
            if (value) k.SetValue("RoomCast", $"\"{Exe}\" --tray");
            else k.DeleteValue("RoomCast", false);
        }
    }

    public static void CloseRunning()
    {
        if (EventWaitHandle.TryOpenExisting("RoomCast.Quit", out var quit)) { quit.Set(); quit.Dispose(); Thread.Sleep(1200); }
        var me = Environment.ProcessId;
        foreach (var p in Process.GetProcesses())
            if (p.Id != me && (p.ProcessName.Equals("RoomCast", StringComparison.OrdinalIgnoreCase) || p.ProcessName.Equals("MultiRoom", StringComparison.OrdinalIgnoreCase)))
                try { p.Kill(); p.WaitForExit(4000); } catch { }
    }

    static void RemoveOldApp()
    {
        using (var k = Registry.CurrentUser.CreateSubKey(RunKey)) k.DeleteValue("MultiRoom", false);
        foreach (var f in new[] { Link(Environment.SpecialFolder.Programs, "Multi-room"), Link(Environment.SpecialFolder.DesktopDirectory, "Multi-room") })
            try { File.Delete(f); } catch { }
        Registry.CurrentUser.DeleteSubKeyTree(UninstallRoot + "MultiRoom", false);
        var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        foreach (var d in new[] { Path.Combine(local, "Programs", "MultiRoom"), Path.Combine(local, "MultiRoom") })
            try { if (Directory.Exists(d)) Directory.Delete(d, true); } catch { }
    }

    /// <summary>Copia in Programmi la cartella da cui sta girando l'installer: l'app resta scompattata e parte subito.</summary>
    static void CopyApp()
    {
        var source = AppContext.BaseDirectory;
        if (Directory.Exists(Folder))
            for (var attempt = 0; ; attempt++)
            {
                try { Directory.Delete(Folder, true); break; }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException && attempt < 6) { Thread.Sleep(500); }
            }
        foreach (var file in Directory.GetFiles(source, "*", SearchOption.AllDirectories))
        {
            var target = Path.Combine(Folder, Path.GetRelativePath(source, file));
            Directory.CreateDirectory(Path.GetDirectoryName(target));
            File.Copy(file, target, true);
        }
    }

    public static void Run(bool desktop, bool autostart, bool removeOld)
    {
        CloseRunning();
        CopyApp();
        if (removeOld) RemoveOldApp();
        Shortcut(Link(Environment.SpecialFolder.Programs, "RoomCast"));
        if (desktop) Shortcut(Link(Environment.SpecialFolder.DesktopDirectory, "RoomCast"));
        Autostart = autostart;
        using var k = Registry.CurrentUser.CreateSubKey(UninstallRoot + "RoomCast");
        k.SetValue("DisplayName", "RoomCast");
        k.SetValue("DisplayVersion", Updater.Current);
        k.SetValue("DisplayIcon", Exe);
        k.SetValue("InstallLocation", Folder);
        k.SetValue("UninstallString", $"\"{Exe}\" --uninstall");
        var bytes = new DirectoryInfo(Folder).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length);
        k.SetValue("EstimatedSize", (int)(bytes / 1024), RegistryValueKind.DWord);
        k.SetValue("NoModify", 1, RegistryValueKind.DWord);
        k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
    }

    static void Shortcut(string path)
    {
        try
        {
            var type = Type.GetTypeFromProgID("WScript.Shell");
            var shell = Activator.CreateInstance(type);
            var link = type.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { path });
            var lt = link.GetType();
            lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, link, new object[] { Exe });
            lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, link, new object[] { Folder });
            lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, link, null);
        }
        catch { /* senza collegamento l'app si installa lo stesso */ }
    }

    public static void Uninstall()
    {
        CloseRunning();
        Autostart = false;
        foreach (var f in new[] { Link(Environment.SpecialFolder.Programs, "RoomCast"), Link(Environment.SpecialFolder.DesktopDirectory, "RoomCast") })
            try { File.Delete(f); } catch { }
        Registry.CurrentUser.DeleteSubKeyTree(UninstallRoot + "RoomCast", false);
        try { Directory.Delete(Settings.Folder, true); } catch { }
        try { Directory.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RoomCast"), true); } catch { }
        // l'app non può cancellare se stessa: lo fa un comando dopo la chiusura
        Process.Start(new ProcessStartInfo("cmd.exe", $"/c ping 127.0.0.1 -n 4 >nul & rmdir /s /q \"{Folder}\"")
        { CreateNoWindow = true, UseShellExecute = false, WorkingDirectory = Path.GetTempPath() });
    }
}

/// <summary>Scorciatoie globali: un thread con la sua coda di messaggi.</summary>
[SupportedOSPlatform("windows")]
public static class Hotkeys
{
    [StructLayout(LayoutKind.Sequential)]
    struct Msg { public IntPtr Window; public uint Message; public IntPtr W; public IntPtr L; public uint Time; public int X, Y; }
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);
    [DllImport("user32.dll")] static extern int GetMessage(out Msg msg, IntPtr window, uint min, uint max);

    /// <param name="pressed">1 volume su, 2 volume giù, 3 muto, 4 mostra finestra</param>
    public static void Start(Action<int> pressed)
    {
        new Thread(() =>
        {
            const uint ctrlAlt = 0x0001 | 0x0002;
            var keys = new uint[] { 0x26, 0x28, 0x4D, 0x52 };   // su, giù, M, R
            for (var i = 0; i < keys.Length; i++) RegisterHotKey(IntPtr.Zero, i + 1, ctrlAlt, keys[i]);
            while (GetMessage(out var m, IntPtr.Zero, 0, 0) > 0)
                if (m.Message == 0x0312) pressed((int)m.W);
        }) { IsBackground = true }.Start();
    }
}

/// <summary>Dal meno al più importante.</summary>
public enum Level { Feature, Fix, Hotfix, Breaking }

public record Release(string Version, Level Level, string Notes, string Setup, string Sums, bool Beta = false);

public static class Store
{
    public const string Page = "ms-windows-store://pdp/?productid=9N1V579547X0";

    [System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    static extern int GetCurrentPackageFullName(ref int length, System.Text.StringBuilder name);

    /// <summary>L'app gira dal pacchetto del Microsoft Store: installazione, aggiornamenti e avvio automatico sono di Windows.</summary>
    public static readonly bool Packaged = OperatingSystem.IsWindows() && Check();

    static bool Check() { var length = 0; return GetCurrentPackageFullName(ref length, null) != 15700; } // APPMODEL_ERROR_NO_PACKAGE
}

public static class Updater
{
    /// <summary>"utente/repository" su GitHub, inserito dalla build di rilascio (-p:RepoSlug=...).</summary>
    public static readonly string Repository = typeof(Updater).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>()
        .FirstOrDefault(a => a.Key == "Repository")?.Value ?? "";
    public static string Current => typeof(Updater).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";

    static HttpClient Client(int seconds)
    {
        var http = new HttpClient { Timeout = TimeSpan.FromSeconds(seconds) };
        http.DefaultRequestHeaders.UserAgent.ParseAdd("RoomCast");
        return http;
    }

    const string Site = "https://roomcast.brindisicontroll.eu";

    /// <summary>GitHub ha solo le versioni stabili e aperte a tutti; le beta non ci finiscono più
    /// (si scaricano dal sito dietro al codice). beta/ticket: se chi chiede ha un codice beta
    /// sbloccato, si controlla anche quel canale e si prende la versione più recente tra le due.</summary>
    public static async Task<Release> Check(bool beta = false, string ticket = null)
    {
        Release stable = null;
        if (Repository.Length > 0)
        {
            using var http = Client(15);
            try { stable = Pick(await http.GetStringAsync($"https://api.github.com/repos/{Repository}/releases?per_page=30"), Version.Parse(Current)); }
            catch { /* GitHub irraggiungibile: ci si accontenta della beta, se c'è */ }
        }
        if (!beta || string.IsNullOrEmpty(ticket)) return stable;
        Release fromBeta;
        try { fromBeta = await CheckBeta(ticket); } catch { fromBeta = null; }
        if (fromBeta == null) return stable;
        if (stable == null) return fromBeta;
        return Version.Parse(fromBeta.Version) >= Version.Parse(stable.Version) ? fromBeta : stable;
    }

    /// <summary>L'ultima build beta pubblicata sul sito, per chi ha un codice valido; null se non
    /// c'è niente di più nuovo o se il sito non risponde.</summary>
    public static async Task<Release> CheckBeta(string ticket)
    {
        using var http = Client(15);
        var json = await http.GetStringAsync($"{Site}/api/beta/update?ticket={Uri.EscapeDataString(ticket)}");
        var n = JsonNode.Parse(json);
        if (n?["ok"]?.GetValue<bool>() != true) return null;
        var d = n["data"];
        if (!Version.TryParse(d?["version"]?.ToString(), out var v) || v <= Version.Parse(Current)) return null;
        var italian = App.T("Day") == "Zona giorno";
        var notes = d[italian ? "notesIt" : "notesEn"]?.ToString() ?? "";
        return new Release(v.ToString(3), Level.Fix, notes,
            $"{Site}/api/beta/engine?ticket={Uri.EscapeDataString(ticket)}&what=app-windows",
            d["sha256"]?.ToString() ?? "", true);
    }

    /// <summary>La versione più nuova; il livello è il più alto tra tutte quelle saltate.</summary>
    public static Release Pick(string json, Version current, bool beta = false)
    {
        var newer = JsonNode.Parse(json).AsArray()
            .Where(r => !(bool)r["draft"] && (beta || !(bool)r["prerelease"]))
            .Select(r => (release: r, version: Version.TryParse(r["tag_name"]?.ToString().TrimStart('v'), out var v) ? v : null))
            .Where(x => x.version != null && x.version > current)
            .OrderByDescending(x => x.version).ToList();
        if (newer.Count == 0) return null;
        static Level Of(JsonNode r)
        {
            var m = System.Text.RegularExpressions.Regex.Match(r["body"]?.ToString() ?? "", @"roomcast:level=(\w+)");
            return m.Success && Enum.TryParse<Level>(m.Groups[1].Value, true, out var level) && Enum.IsDefined(level) ? level : Level.Fix;
        }
        var latest = newer[0].release;
        string Asset(string name) => latest["assets"]?.AsArray().FirstOrDefault(a => a?["name"]?.ToString() == name)?["browser_download_url"]?.ToString();
        var notes = Notes(latest["body"]?.ToString() ?? "", App.T("Day") == "Zona giorno");
        return new Release(newer[0].version.ToString(3), newer.Max(x => Of(x.release)), notes, Asset("RoomCast-Setup.exe"), Asset("SHA256SUMS.txt"), (bool)latest["prerelease"]);
    }

    /// <summary>Dal testo del rilascio (Markdown) alle sole novità, nella lingua dell'app: niente titoli né tabella dei file.</summary>
    public static string Notes(string body, bool italian)
    {
        var part = System.Text.RegularExpressions.Regex.Match(body, "<!-- roomcast:" + (italian ? "it" : "en") + @" -->(.*?)(?=<!-- roomcast:|$)", System.Text.RegularExpressions.RegexOptions.Singleline);
        if (part.Success) body = part.Groups[1].Value;
        var text = System.Text.RegularExpressions.Regex.Replace(body, "<!--.*?-->", "", System.Text.RegularExpressions.RegexOptions.Singleline).Replace("\r", "");
        text = text.Split("\n## Download")[0];
        var sections = System.Text.RegularExpressions.Regex.Split("\n" + text, "\n### ");
        var mine = sections.FirstOrDefault(s => s.StartsWith(italian ? "Novità\n" : "What's new\n"));
        if (mine != null) text = mine[(mine.IndexOf('\n') + 1)..];
        return System.Text.RegularExpressions.Regex.Replace(text, @"(?m)^#+\s*|[`*]", "").Trim();
    }

    /// <summary>Scarica l'installer, controlla l'impronta e lo avvia in modalità aggiornamento.
    /// Le beta vengono dal sito (Sums è già l'impronta, non un file da scaricare a parte) invece
    /// che da GitHub (Sums è l'url di SHA256SUMS.txt, come per le versioni stabili).</summary>
    public static async Task Apply(Release release)
    {
        string expected;
        using var http = Client(900);
        if (release.Beta)
        {
            if (release.Setup?.StartsWith($"{Site}/api/beta/engine?", StringComparison.OrdinalIgnoreCase) != true || string.IsNullOrEmpty(release.Sums))
                throw new InvalidOperationException("rilascio incompleto");
            expected = release.Sums;
        }
        else
        {
            var prefix = $"https://github.com/{Repository}/releases/download/";
            if (release.Setup?.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) != true || release.Sums?.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) != true)
                throw new InvalidOperationException("rilascio incompleto");
            var sums = await http.GetStringAsync(release.Sums);
            expected = sums.Split('\n').FirstOrDefault(l => l.TrimEnd().EndsWith("RoomCast-Setup.exe"))?.Split(' ')[0];
        }
        var data = await http.GetByteArrayAsync(release.Setup);
        var hash = Convert.ToHexString(SHA256.HashData(data)).ToLowerInvariant();
        if (string.IsNullOrEmpty(expected) || !string.Equals(expected, hash, StringComparison.OrdinalIgnoreCase))
            throw new IOException("il file scaricato non è valido");
        var file = Path.Combine(Path.GetTempPath(), $"RoomCast-Setup-{release.Version}.exe");
        await File.WriteAllBytesAsync(file, data);
        Process.Start(new ProcessStartInfo(file, "/UPDATE") { UseShellExecute = true });
    }
}
