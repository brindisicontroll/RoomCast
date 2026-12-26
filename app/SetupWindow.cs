using System;
using System.Diagnostics;
using System.Runtime.Versioning;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Layout;
using Avalonia.Media;
using RoomCast.Core;

namespace RoomCast;

[SupportedOSPlatform("windows")]
class SetupWindow : Window
{
    public SetupWindow(IClassicDesktopStyleApplicationLifetime life, bool uninstall, bool automatic = false)
    {
        var it = App.Lang == "it";
        string L(string a, string b) => it ? a : b;
        Title = "RoomCast";
        Width = 480; Height = 400; CanResize = false;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Background = Brush.Parse("#0F1115");
        Icon = new WindowIcon(Avalonia.Platform.AssetLoader.Open(new Uri("avares://RoomCast/Assets/app.ico")));
        Closed += (_, _) => life.Shutdown();

        var update = !uninstall && Install.Exists;
        var title = new TextBlock { Classes = { "h1" }, Text = uninstall ? L("Disinstalla RoomCast", "Uninstall RoomCast") : update ? L("Aggiorna RoomCast", "Update RoomCast") : L("Installa RoomCast", "Install RoomCast") };
        var sub = new TextBlock { Classes = { "muted" }, Text = uninstall ? L("Rimuove l'app e le sue impostazioni da questo utente.", "Removes the app and its settings for this user.") : L("La stessa musica in ogni stanza, in sincronia.", "The same music in every room, in sync.") };
        // aggiornando, le caselle partono da quello che hai adesso
        var desktop = new CheckBox { IsChecked = !update || Install.DesktopShortcut, Content = L("Collegamento sul desktop", "Desktop shortcut") };
        var auto = new CheckBox { IsChecked = !update || Install.Autostart, Content = L("Avvia con Windows, ridotto nella tray", "Start with Windows, in the tray") };
        var old = new CheckBox { IsChecked = true, IsVisible = Install.OldAppPresent, Content = L("Rimuovi la vecchia app Multi-room", "Remove the old Multi-room app") };
        var note = new TextBlock { Classes = { "muted" } };
        var go = new Button { Classes = { "primary" }, Content = uninstall ? L("Disinstalla", "Uninstall") : update ? L("Aggiorna", "Update") : L("Installa", "Install") };
        var cancel = new Button { Content = L("Annulla", "Cancel") };
        cancel.Click += (_, _) => Close();
        go.Click += async (_, _) =>
        {
            go.IsEnabled = cancel.IsEnabled = false;
            note.Text = L("Un momento…", "One moment…");
            try
            {
                bool d = desktop.IsChecked == true, a = auto.IsChecked == true, o = old.IsVisible && old.IsChecked == true;
                await Task.Run(() => { if (!OperatingSystem.IsWindows()) return; if (uninstall) Install.Uninstall(); else Install.Run(d, a, o); });
                if (!uninstall)
                {
                    // scarico qui il componente audio, così il primo avvio è immediato; se non riesce ci riprova l'app
                    note.Text = L("Preparo l'audio…", "Preparing audio…");
                    try { await Player.Ensure().WaitAsync(TimeSpan.FromSeconds(45)); } catch { }
                    // cartella di lavoro esplicita: quella temporanea dell'installer deve potersi cancellare
                    Process.Start(new ProcessStartInfo(Install.Exe) { UseShellExecute = false, WorkingDirectory = Install.Folder });
                }
                Close();
            }
            catch (Exception x) { note.Text = x.Message; go.IsEnabled = cancel.IsEnabled = true; }
        };
        var options = new StackPanel { Spacing = 4, IsVisible = !uninstall, Children = { desktop, auto, old } };
        var buttons = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, HorizontalAlignment = HorizontalAlignment.Right, Children = { cancel, go } };
        DockPanel.SetDock(buttons, Dock.Bottom);
        // aggiornamento chiesto dall'app: parte da solo, con le scelte di prima
        if (automatic) Opened += (_, _) => go.RaiseEvent(new Avalonia.Interactivity.RoutedEventArgs(Button.ClickEvent));
        Content = new DockPanel { Margin = new Thickness(28), Children = { buttons, new StackPanel { Spacing = 12, Children = { title, sub, options, note } } } };
    }
}
