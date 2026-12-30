using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Headless;
using Avalonia.Platform;
using Avalonia.Threading;
using RoomCast.Core;

namespace RoomCast;

static class Program
{
    static string[] arguments = Array.Empty<string>();

    [STAThread]
    static int Main(string[] args)
    {
        arguments = args;
        // --screenshots <cartella> [it|en] [server]: disegna le schermate senza monitor (README e controllo grafico)
        if (args.Length >= 2 && args[0] == "--screenshots")
        {
            Screenshots(args[1], args.Length > 2 ? args[2] : "it", args.Length > 3 ? args[3] : null);
            return 0;
        }
        return AppBuilder.Configure<App>().UsePlatformDetect().WithInterFont().StartWithClassicDesktopLifetime(args);
    }

    public static void Launch(Application app, IClassicDesktopStyleApplicationLifetime life)
    {
        var settings = Settings.Load();
        if (settings.Language != "") App.SetLanguage(settings.Language);
        life.ShutdownMode = ShutdownMode.OnExplicitShutdown;

        if (OperatingSystem.IsWindows())
        {
            if (arguments.Contains("--setup")) { new SetupWindow(life, false, arguments.Contains("--update")).Show(); return; }
            if (arguments.Contains("--uninstall")) { new SetupWindow(life, true).Show(); return; }
        }

        var mutex = new Mutex(true, "RoomCast.Single", out var first);
        EventWaitHandle show = null, quit = null;
        if (OperatingSystem.IsWindows())
        {
            show = new EventWaitHandle(false, EventResetMode.AutoReset, "RoomCast.Show");
            if (!first) { show.Set(); life.Shutdown(); return; }   // già aperta: porta in primo piano
            quit = new EventWaitHandle(false, EventResetMode.AutoReset, "RoomCast.Quit");
        }

        var window = new MainWindow(settings, null);
        window.Quitting += () => { mutex.Dispose(); life.Shutdown(); };
        if (show != null)
        {
            ThreadPool.RegisterWaitForSingleObject(show, (_, _) => Dispatcher.UIThread.Post(window.ShowUp), null, -1, false);
            ThreadPool.RegisterWaitForSingleObject(quit, (_, _) => Dispatcher.UIThread.Post(window.Quit), null, -1, false);
            if (OperatingSystem.IsWindows()) Hotkeys.Start(id => Dispatcher.UIThread.Post(() => window.Hotkey(id)));
        }

        var icon = new TrayIcon { Icon = new WindowIcon(AssetLoader.Open(new Uri("avares://RoomCast/Assets/app.ico"))), ToolTipText = "RoomCast" };
        icon.Clicked += (_, _) => window.ShowUp();
        var open = new NativeMenuItem(App.T("TrayOpen")); open.Click += (_, _) => window.ShowUp();
        var mute = new NativeMenuItem(App.T("Muted")); mute.Click += (_, _) => window.Hotkey(3);
        var exit = new NativeMenuItem(App.T("TrayQuit")); exit.Click += (_, _) => window.Quit();
        icon.Menu = new NativeMenu { open, mute, new NativeMenuItemSeparator(), exit };
        TrayIcon.SetIcons(app, new TrayIcons { icon });

        if (!arguments.Contains("--tray")) window.Show();
        _ = window.Boot();
    }

    static void Screenshots(string dir, string lang, string server)
    {
        Directory.CreateDirectory(dir);
        AppBuilder.Configure<App>().UseSkia().WithInterFont()
            .UseHeadless(new AvaloniaHeadlessPlatformOptions { UseHeadlessDrawing = false })
            .SetupWithoutStarting();
        App.SetLanguage(lang);
        foreach (var page in new[] { "home", "sources", "server", "settings", "welcome", "update" })
        {
            var settings = new Settings { Language = lang, Playing = false, Server = server ?? "raspberrypi.local" };
            IBackend backend = server == null ? new DemoBackend() : new SnapcastBackend(server, settings);
            if (server?.EndsWith(":18780") == true) backend = new RoomCastBackend(server, "");
            var w = new MainWindow(settings, backend);
            // lo Store vuole schermate di almeno 1366x768: ROOMCAST_SHOT=1366x768
            if (Environment.GetEnvironmentVariable("ROOMCAST_SHOT")?.Split('x') is { Length: 2 } size) { w.Width = double.Parse(size[0]); w.Height = double.Parse(size[1]); }
            w.Show();
            var task = w.Refresh();
            for (var i = 0; i < 400 && !task.IsCompleted; i++) { Dispatcher.UIThread.RunJobs(); Thread.Sleep(10); }
            w.Go(page == "update" ? "home" : page);
            if (server == null) w.ShowDemoAudio();
            if (page == "update") w.ShowDemoUpdate();
            if (page == "welcome") w.ShowDemoFound();
            Dispatcher.UIThread.RunJobs();
            w.CaptureRenderedFrame().Save(Path.Combine(dir, $"{page}-{lang}.png"));
            w.Quit();
        }
        if (server == null) Banner.Render(dir, lang);
    }
}
