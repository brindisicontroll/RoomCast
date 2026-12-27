using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Input.Platform;
using Avalonia.Layout;
using Avalonia.Media;
using RoomCast.Core;

namespace RoomCast;

/// <summary>"Non trovo il server?": una cosa da controllare per volta.</summary>
public class TroubleWindow : Window
{
    const string Restart = "sudo systemctl restart snapserver";
    readonly bool it = App.Lang == "it";
    readonly Func<string, string, Task> use;
    readonly TextBox address = new() { Watermark = "192.168.1.10" };
    readonly TextBox password = new() { PasswordChar = '●' };
    readonly List<string> log = new();
    readonly TextBlock number = new() { Classes = { "muted" } }, title = new() { Classes = { "h1" }, TextWrapping = TextWrapping.Wrap };
    readonly StackPanel body = new() { Spacing = 12 };
    readonly Button back = new(), next = new() { Classes = { "primary" } };
    public int Step { get; private set; }
    const int Steps = 5;

    string L(string a, string b) => it ? a : b;

    public TroubleWindow(string server, Func<string, string, Task> useServer)
    {
        use = useServer;
        address.Text = server;
        Title = L("Non trovo il server", "Server not found");
        Width = 560; Height = 560; MinWidth = 420; MinHeight = 420;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        Background = Brush.Parse("#0F1115");
        Icon = new WindowIcon(Avalonia.Platform.AssetLoader.Open(new Uri("avares://RoomCast/Assets/app.ico")));
        back.Content = L("Indietro", "Back");
        back.Click += (_, _) => Show(Step - 1);
        next.Click += (_, _) => { if (Step == Steps - 1) Close(); else Show(Step + 1); };
        var copy = new Button { Content = L("Copia diagnostica", "Copy diagnostics") };
        copy.Click += async (_, _) => { await Copy(Report()); copy.Content = L("Copiata", "Copied"); };
        var buttons = new DockPanel { Margin = new Thickness(0, 14, 0, 0) };
        var nav = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, Children = { back, next } };
        DockPanel.SetDock(nav, Dock.Right);
        copy.HorizontalAlignment = HorizontalAlignment.Left;
        buttons.Children.Add(nav); buttons.Children.Add(copy);
        DockPanel.SetDock(buttons, Dock.Bottom);
        var head = new StackPanel { Spacing = 2, Margin = new Thickness(0, 0, 0, 14), Children = { number, title } };
        DockPanel.SetDock(head, Dock.Top);
        Content = new DockPanel { Margin = new Thickness(24), Children = { buttons, head, new ScrollViewer { Content = body } } };
        Show(0);
    }

    public void Show(int step)
    {
        Step = Math.Clamp(step, 0, Steps - 1);
        number.Text = L($"Controllo {Step + 1} di {Steps}", $"Check {Step + 1} of {Steps}");
        back.IsEnabled = Step > 0;
        next.Content = Step == Steps - 1 ? L("Chiudi", "Close") : L("Avanti", "Next");
        body.Children.Clear();
        switch (Step)
        {
            case 0: Network(); break;
            case 1: Guests(); break;
            case 2: Address(); break;
            case 3: ServerOn(); break;
            default: Firewall(); break;
        }
    }

    TextBlock Say(string text, string color = null)
    {
        var t = new TextBlock { Text = text, TextWrapping = TextWrapping.Wrap };
        if (color != null) t.Foreground = Brush.Parse(color);
        body.Children.Add(t);
        return t;
    }

    Button Add(string text, Action click, bool primary = false)
    {
        var b = new Button { Content = text };
        if (primary) b.Classes.Add("primary");
        b.Click += (_, _) => click();
        body.Children.Add(b);
        return b;
    }

    void Network()
    {
        title.Text = L("Sono sulla stessa rete?", "Are they on the same network?");
        Say(L("Questo computer e il server devono stare sullo stesso router, via Wi-Fi o cavo.", "This computer and the server must be on the same router, over Wi-Fi or cable."));
        var mine = Discovery.MyAddresses();
        Say(mine == "" ? L("Questo computer non risulta collegato a una rete di casa.", "This computer does not seem to be on a home network.")
                       : L("Indirizzo di questo computer: ", "This computer's address: ") + mine);
        var theirs = Diagnose.Subnet(address.Text?.Trim() ?? "");
        var subnets = mine.Split(", ").Select(Diagnose.Subnet).Where(s => s != null).ToList();
        if (theirs != null && subnets.Count > 0)
        {
            if (subnets.Contains(theirs)) Say(L($"Il server ({address.Text.Trim()}) sembra sulla stessa rete.", $"The server ({address.Text.Trim()}) seems to be on the same network."), "#5DBF93");
            else Say(L($"Questo computer è su {subnets[0]}.x, il server su {address.Text.Trim()}: sembrano reti diverse. Collega entrambi allo stesso router.",
                       $"This computer is on {subnets[0]}.x, the server on {address.Text.Trim()}: they look like different networks. Connect both to the same router."), "#F07575");
        }
        else Say(L("Gli indirizzi dei due devono iniziare allo stesso modo, per esempio 192.168.1.", "Both addresses should start the same way, for example 192.168.1."));
        Add(L("Riprova", "Retry"), () => Show(Step));
    }

    void Guests()
    {
        title.Text = L("Rete ospiti, ripetitore o VPN?", "Guest network, repeater or VPN?");
        Say(L("Spegni la VPN su questo computer.", "Turn off the VPN on this computer."));
        Say(L("Non usare la rete ospiti.", "Do not use the guest network."));
        Say(L("Con un ripetitore che crea una rete separata, collegati al router principale.", "If a repeater creates a separate network, connect to the main router."));
        Add(L("Fatto, prova l'indirizzo", "Done, test the address"), () => Show(2), true);
    }

    void Address()
    {
        title.Text = L("Prova l'indirizzo del server", "Test the server address");
        Say(L("Scrivi l'indirizzo del server. Lo trovi nel tuo router, tra i dispositivi collegati.", "Type the server address. Your router lists it among connected devices."));
        foreach (var box in new Control[] { address, password }) (box.Parent as Panel)?.Children.Remove(box);
        password.Watermark = L("Password, se il server ne ha una", "Password, if the server has one");
        body.Children.Add(address);
        body.Children.Add(password);
        Say(L("La password viaggia senza cifratura nella tua rete di casa: usala solo su una rete di cui ti fidi.", "The password travels unencrypted on your home network: only use it on a network you trust."), "#98A1B0").FontSize = 12;
        Button test = null;
        var result = new TextBlock { TextWrapping = TextWrapping.Wrap };
        var useIt = new Button { Content = L("Usa questo server", "Use this server"), IsVisible = false, Classes = { "primary" } };
        test = Add(L("Prova", "Test"), async () =>
        {
            var host = (address.Text ?? "").Trim();
            test.IsEnabled = false; useIt.IsVisible = false;
            result.Foreground = Brush.Parse("#98A1B0"); result.Text = L("Provo…", "Testing…");
            var r = await Diagnose.Probe(host, password.Text ?? "");
            log.Add($"{DateTime.Now:HH:mm:ss} {(Diagnose.ValidHost(host) ? host : "?")}: {r}");
            result.Text = Explain(r);
            result.Foreground = Brush.Parse(r == ProbeResult.Ok ? "#5DBF93" : "#F07575");
            useIt.IsVisible = r == ProbeResult.Ok;
            test.IsEnabled = true;
        });
        useIt.Click += async (_, _) => { await use((address.Text ?? "").Trim(), password.Text ?? ""); Close(); };
        body.Children.Add(result);
        body.Children.Add(useIt);
    }

    string Explain(ProbeResult r) => r switch
    {
        ProbeResult.Ok => L("Raggiungibile: il server risponde.", "Reachable: the server answers."),
        ProbeResult.NeedsPassword => L("Il server risponde. Scrivi la password e premi di nuovo Prova.", "The server answers. Type the password and press Test again."),
        ProbeResult.WrongPassword => L("Il server risponde, ma la password è sbagliata.", "The server answers, but the password is wrong."),
        ProbeResult.SnapcastDown => L("Il server risponde, ma Snapcast (il programma che manda l'audio) è fermo. Vai avanti.", "The server answers, but Snapcast (the program that sends the audio) is stopped. Go on."),
        ProbeResult.BadAddress => L("Scrivi solo l'indirizzo, per esempio 192.168.1.10.", "Type only the address, for example 192.168.1.10."),
        _ => L("Non risponde. Controlla l'indirizzo e che il server sia acceso.", "No answer. Check the address and that the server is on."),
    };

    void ServerOn()
    {
        title.Text = L("Il server è acceso?", "Is the server on?");
        Say(L("Controlla che il computer del server sia alimentato e collegato alla rete.", "Check the server computer is powered and on the network."));
        Say(L("Se Snapcast è fermo, esegui questo comando sul server:", "If Snapcast is stopped, run this command on the server:"));
        body.Children.Add(new SelectableTextBlock { Text = Restart, FontFamily = new FontFamily("Consolas, monospace") });
        Button copy = null;
        copy = Add(L("Copia il comando", "Copy the command"), async () => { await Copy(Restart); copy.Content = L("Copiato", "Copied"); });
        Say(L("Non riavviarlo mentre qualcuno sta ascoltando: la musica si interrompe.", "Do not restart it while someone is listening: the music stops."), "#E0AC4C");
        Add(L("Riprova", "Retry"), () => Show(2));
    }

    void Firewall()
    {
        title.Text = L("C'è un firewall?", "Is there a firewall?");
        Say(L("Sul server lascia aperte le porte 8780, 1704 e 1705 per la rete di casa.", "On the server, keep ports 8780, 1704 and 1705 open to your home network."));
        Say(L("Su Windows, consenti RoomCast e snapclient sulle reti private.", "On Windows, allow RoomCast and snapclient on private networks."));
        Say(L("Non aprire queste porte verso internet.", "Do not open these ports to the internet."));
        Add(L("Apri la guida", "Open the guide"), () => Open(it ? "https://roomcast.brindisicontroll.eu/docs/problemi" : "https://roomcast.brindisicontroll.eu/en/docs/troubleshooting"));
        Add(L("Riprova", "Retry"), () => Show(2));
    }

    static void Open(string url)
    {
        try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { }
    }

    async Task Copy(string text)
    {
        if (Clipboard != null) await Clipboard.SetTextAsync(text);
    }

    /// <summary>Solo versione, sistema, indirizzi locali ed esiti: mai la password.</summary>
    public string Report()
    {
        var host = (address.Text ?? "").Trim();
        return string.Join("\n", new[]
        {
            $"RoomCast {Assembly.GetExecutingAssembly().GetName().Version?.ToString(3)}",
            $"{RuntimeInformation.OSDescription}",
            $"{L("Questo dispositivo", "This device")}: {Discovery.MyAddresses()}",
            $"Server: {(Diagnose.ValidHost(host) ? host : "-")}",
        }.Concat(log));
    }
}
