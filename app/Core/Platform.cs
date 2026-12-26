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

public static class Updater
{
    /// <summary>"utente/repository" su GitHub, inserito dalla build di rilascio (-p:RepoSlug=...).</summary>
    public static readonly string Repository = typeof(Updater).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>()
        .FirstOrDefault(a => a.Key == "Repository")?.Value ?? "";
    public static string Current => typeof(Updater).Assembly.GetName().Version?.ToString(3) ?? "0.0.0";

    public static async Task<(Version version, string url)?> Check()
    {
        if (Repository.Length == 0) return null;
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };
        http.DefaultRequestHeaders.UserAgent.ParseAdd("RoomCast");
        var release = JsonNode.Parse(await http.GetStringAsync($"https://api.github.com/repos/{Repository}/releases/latest"));
        if (!Version.TryParse(release?["tag_name"]?.ToString().TrimStart('v'), out var v) || v <= Version.Parse(Current)) return null;
        var asset = release["assets"]?.AsArray().FirstOrDefault(a => a?["name"]?.ToString() == "RoomCast-Setup.exe");
        return asset == null ? null : (v, asset["browser_download_url"].ToString());
    }

    public static async Task Apply(string url)
    {
        if (!url.StartsWith($"https://github.com/{Repository}/releases/download/", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("indirizzo di aggiornamento non valido");
        using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(10) };
        var file = Path.Combine(Path.GetTempPath(), "RoomCast-Setup.exe");
        await File.WriteAllBytesAsync(file, await http.GetByteArrayAsync(url));
        Process.Start(new ProcessStartInfo(file) { UseShellExecute = true });
    }
}
