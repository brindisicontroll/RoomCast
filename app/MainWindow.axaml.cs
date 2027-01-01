using System.Runtime.InteropServices;
using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.Primitives;
using Avalonia.Input;
using Avalonia.Interactivity;
using Avalonia.Layout;
using Avalonia.Markup.Xaml;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Threading;
using Avalonia.VisualTree;
using RoomCast.Core;

namespace RoomCast;

public partial class MainWindow : Window
{
    readonly Settings settings;
    IBackend backend;
    readonly Player player = new();
    readonly DispatcherTimer timer = new() { Interval = TimeSpan.FromSeconds(2) };
    readonly ObservableCollection<RoomVm> rooms = new(), delays = new(), offline = new();
    readonly Dictionary<string, RoomVm> byId = new();
    ServerState state;
    RoomVm mine;
    Slider active;
    // mentre trascini, il valore del cursore parte ogni 80 ms
    readonly DispatcherTimer liveTimer = new() { Interval = TimeSpan.FromMilliseconds(80) };
    int liveSent, groupAvg;
    Dictionary<string, int> groupBase;
    readonly Dictionary<string, object> queued = new();
    readonly HashSet<string> sending = new();
    bool refreshing, quitting, loadingDevices, starting, audioError;
    string page = "home", coverKey, trackKey, groupsKey;
    Release update;
    DateTime nextCheck = DateTime.MinValue;
    string seenAirName, seenName, reportedOs;
    int seenBuffer;
    static readonly string RealOs = !OperatingSystem.IsWindows() ? null : Environment.OSVersion.Version.Build >= 22000 ? "Windows 11" : "Windows 10";
    DateTime retryAt = DateTime.MinValue, groupHold = DateTime.MinValue;
    List<AudioDevice> devices = new();
    Action<bool> dialogDone;

    public event Action Quitting;

    T F<T>(string name) where T : Control => this.FindControl<T>(name);
    static string T(string key) => App.T(key);

    public MainWindow() : this(Settings.Load(), new DemoBackend()) { }

    public MainWindow(Settings s, IBackend b)
    {
        settings = s;
        backend = b;
        AvaloniaXamlLoader.Load(this);
        F<ItemsControl>("Rooms").ItemsSource = rooms;
        F<ItemsControl>("OfflineRooms").ItemsSource = offline;
        Tint(null);
        F<ItemsControl>("Delays").ItemsSource = delays;
        foreach (var p in new[] { "Home", "Server", "Settings" })
            F<Button>("Nav" + p).Click += (_, _) => Go(p.ToLower());

        // i cursori mandano comandi solo quando è l'utente a muoverli, mai per un aggiornamento dal server
        AddHandler(PointerPressedEvent, (_, e) => { active = SliderOf(e.Source); Hold(active); StartLive(); }, RoutingStrategies.Tunnel, true);
        liveTimer.Tick += (_, _) => Live();
        AddHandler(PointerReleasedEvent, (_, _) => { var x = active; active = null; liveTimer.Stop(); if (x != null) Dispatcher.UIThread.Post(() => { Commit(x); groupBase = null; }); }, RoutingStrategies.Tunnel, true);
        AddHandler(KeyUpEvent, (_, e) => { if (e.Key is Key.Left or Key.Right or Key.Up or Key.Down && SliderOf(e.Source) is { } x) Commit(x); }, RoutingStrategies.Tunnel, true);
        AddHandler(Button.ClickEvent, RoomClick, RoutingStrategies.Bubble);
        F<Slider>("BufferSlider").ValueChanged += (_, e) => F<TextBlock>("BufferLabel").Text = $"{Math.Round(e.NewValue / 50) * 50} ms";

        F<Button>("PcMute").Click += (_, _) => { if (mine != null) Send("mute", mine, !mine.Muted); };
        F<Button>("AudioButton").Click += async (_, _) => { settings.Playing = !settings.Playing; settings.Save(); if (settings.Playing) await StartAudio(); else player.Stop(); ShowAudio(); };
        F<ComboBox>("OutputBox").SelectionChanged += async (_, _) => await PickDevice();
        F<Button>("SrvStart").Click += (_, _) => Server("start", false);
        F<Button>("SrvRestart").Click += (_, _) => Server("restart", true);
        F<Button>("SrvStop").Click += (_, _) => Server("stop", true);
        F<Button>("BufferApply").Click += (_, _) => Confirm(() => Do("buffer", null, (int)(Math.Round(F<Slider>("BufferSlider").Value / 50) * 50)));
        var count = F<ToggleSwitch>("SrvTelemetry");
        count.IsCheckedChanged += (_, _) => { var on = count.IsChecked == true; if (state != null && on != state.Telemetry) { state.Telemetry = on; Do("telemetry", null, on); } };
        F<Button>("NameApply").Click += (_, _) => Do("serverName", null, F<TextBox>("SrvNameBox").Text ?? "");
        F<Button>("AirApply").Click += (_, _) => Confirm(() => Do("airplayName", null, F<TextBox>("AirName").Text ?? ""));
        F<Button>("FriendButton").Click += (_, _) =>
        {
            try { Process.Start(new ProcessStartInfo("https://musicflow.stuporeh.cloud") { UseShellExecute = true }); }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { Say("https://musicflow.stuporeh.cloud"); }
        };
        F<Button>("DiscordButton").Click += (_, _) =>
        {
            try { Process.Start(new ProcessStartInfo("https://discord.gg/CVdWTMRxrd") { UseShellExecute = true }); }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { Say("https://discord.gg/CVdWTMRxrd"); }
        };
        F<Button>("AboutButton").Click += (_, _) =>
        {
            try { Process.Start(new ProcessStartInfo("https://easysolutions.brindisicontroll.eu/roomcast") { UseShellExecute = true }); }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException) { Say("https://easysolutions.brindisicontroll.eu/roomcast"); }
        };
        F<Button>("TroubleButton").Click += (_, _) => Trouble();
        F<Button>("TroubleSettings").Click += (_, _) => Trouble();
        F<Button>("DialogOk").Click += (_, _) => CloseDialog(true);
        F<Button>("DialogCancel").Click += (_, _) => { F<Border>("Dialog").IsVisible = false; dialogDone = null; };
        F<Button>("DialogDelete").Click += (_, _) => CloseDialog(false);
        F<Button>("ManualToggle").Click += (_, _) => F<DockPanel>("ManualRow").IsVisible = true;
        F<Button>("ManualOk").Click += async (_, _) => await UseManual();
        F<Button>("PasswordOk").Click += async (_, _) => await UsePassword();
        F<Button>("ChangeServer").Click += async (_, _) => await Search();
        F<Button>("UpgradeButton").Click += async (_, _) => await Upgrade(true);
        F<Button>("BackButton").Click += (_, _) => Go("home");
        F<Button>("NavSources").Click += (_, _) => Go("sources");
        F<Button>("RadioFind").Click += (_, _) => FindRadio();
        F<TextBox>("RadioQuery").KeyDown += (_, e) => { if (e.Key == Key.Enter) FindRadio(); };
        F<Button>("RadioStop").Click += (_, _) => Do("radioStop", null, null);
        F<Button>("BtSwitch").Click += (_, _) => Do("bluetooth", null, !(state?.Bluetooth?.Enabled ?? false));
        F<Button>("BtPair").Click += (_, _) => Do("bluetoothPair", null, null);
        F<Button>("UpdateButton").Click += async (_, _) => { if (update != null) ShowUpdate(); else await CheckUpdate(true); };
        F<Button>("UpdateBadge").Click += (_, _) => ShowUpdate();
        F<Button>("UpdateLater").Click += (_, _) => F<Border>("UpdateOverlay").IsVisible = false;
        F<Button>("UpdateNow").Click += async (_, _) => await InstallUpdate();
        F<Button>("SrvUpdateButton").Click += (_, _) => Confirm(() => { F<Border>("SrvUpdateCard").IsVisible = false; Do("update", null, null); });
        SetupSettings();
        timer.Tick += async (_, _) => { await Watch(); await Refresh(); if (DateTime.Now >= nextCheck) await CheckUpdate(false); };
        Closing += (_, e) => { if (!quitting && settings.CloseToTray && e.CloseReason == WindowCloseReason.WindowClosing) { e.Cancel = true; Hide(); } else if (!quitting) Quit(); };
        ShowAudio();
        Go("home");
    }

    // ---------- avvio e server ----------
    public async Task Boot()
    {
        timer.Start();
        if (settings.Server == "") { await Search(); return; }
        Connect();
        // prima le stanze a schermo, intanto si prepara l'audio
        var audio = PrepareAudio();
        await Refresh();
        await audio;
        await Upgrade(false);
    }

    void Connect() => backend = settings.Managed
        ? new RoomCastBackend(settings.Server, Secret.Reveal(settings.Password))
        : new SnapcastBackend(settings.Server, settings);

    Found pending;

    /// <summary>Se sul server Snapcast in uso ora c'è anche RoomCast, ci si collega (chiedendo la password).</summary>
    async Task Upgrade(bool asked)
    {
        if (settings.Managed || settings.Server == "") return;
        var host = settings.Server.Split(':')[0];
        Found found;
        try
        {
            using var http = new System.Net.Http.HttpClient { Timeout = TimeSpan.FromSeconds(3) };
            var hello = System.Text.Json.Nodes.JsonNode.Parse(await http.GetStringAsync($"http://{host}:8780/api/hello"));
            found = new Found(host, hello["host"]?.ToString() ?? host, true, (bool)hello["password"]);
        }
        catch (Exception) { if (asked) Say(T("NoRoomCast")); return; }
        if (!found.Password) { await UseServer(host, true, ""); return; }
        pending = found;
        Go("welcome");
        F<Radar>("Radar").Searching = false;
        F<TextBlock>("WelcomeTitle").Text = T("Found");
        F<StackPanel>("FoundList").Children.Clear();
        AddFound(found);
        await Choose(found);
    }
    async Task Search()
    {
        Go("welcome");
        var list = F<StackPanel>("FoundList");
        list.Children.Clear();
        F<Border>("PasswordCard").IsVisible = false;
        var radar = F<Radar>("Radar");
        var title = F<TextBlock>("WelcomeTitle");
        radar.Searching = true;
        title.Text = T("Welcome");
        F<Button>("TroubleButton").IsVisible = false;
        F<TextBlock>("WelcomeSub").Text = T("WelcomeSub");
        var found = await Task.Run(() => Discovery.Scan(f => Dispatcher.UIThread.Post(() => AddFound(f))));
        radar.Searching = false;
        if (found.Count > 0) title.Text = T("Found");
        if (found.Count == 0)
        {
            var mine = Discovery.MyAddresses();
            F<TextBlock>("WelcomeSub").Text = T("NotFound") + (mine == "" ? "" : "\n" + string.Format(T("MyAddress"), mine));
            F<DockPanel>("ManualRow").IsVisible = true;
            F<Button>("TroubleButton").IsVisible = true;
        }
    }

    void Trouble()
    {
        var typed = (F<TextBox>("ManualBox").Text ?? "").Trim();
        new TroubleWindow(typed != "" ? typed : settings.Server, (host, password) => UseServer(host, true, password)).ShowDialog(this);
    }

    void AddFound(Found f)
    {
        var button = new Button { Content = T("Connect"), Classes = { "primary" } };
        button.Click += async (_, _) => await Choose(f);
        DockPanel.SetDock(button, Dock.Right);
        var text = new StackPanel { Children = { new TextBlock { Text = f.Name, Classes = { "h2" } }, new TextBlock { Text = $"{(f.Managed ? "RoomCast" : "Snapcast")} · {f.Address}", Classes = { "muted" } } } };
        var card = new Border { Classes = { "card" }, Child = new DockPanel { Children = { button, text } } };
        var list = F<StackPanel>("FoundList");
        if (f.Managed) list.Children.Insert(0, card); else list.Children.Add(card);
    }

    public void ShowDemoFound() { F<StackPanel>("FoundList").Children.Clear(); AddFound(new Found("192.168.1.20", "raspberrypi", true, false)); }

    async Task Choose(Found f)
    {
        // stessa macchina di prima: riuso la password salvata (mai verso un indirizzo diverso)
        if (f.Password && f.Address == settings.Server && settings.Password != "")
        {
            var saved = Secret.Reveal(settings.Password);
            try { await new RoomCastBackend(f.Address, saved).State(); await UseServer(f.Address, true, saved); return; }
            catch (Exception) { /* non vale più: la chiedo */ }
        }
        if (f.Password) { pending = f; F<Border>("PasswordCard").IsVisible = true; F<TextBox>("PasswordBox").Focus(); return; }
        await UseServer(f.Address, f.Managed, "");
    }

    async Task UsePassword()
    {
        if (pending == null) return;
        var password = F<TextBox>("PasswordBox").Text ?? "";
        try { await new RoomCastBackend(pending.Address, password).State(); }
        catch (AuthException) { Say(T("WrongPassword")); return; }
        catch (Exception) { Say(T("Unreachable")); return; }
        await UseServer(pending.Address, true, password);
    }

    async Task UseManual()
    {
        var host = (F<TextBox>("ManualBox").Text ?? "").Trim();
        if (!System.Text.RegularExpressions.Regex.IsMatch(host, @"^[A-Za-z0-9.\-]{1,100}$")) return;
        try
        {
            using var http = new System.Net.Http.HttpClient { Timeout = TimeSpan.FromSeconds(3) };
            var hello = System.Text.Json.Nodes.JsonNode.Parse(await http.GetStringAsync($"http://{host}:8780/api/hello"));
            await Choose(new Found(host, host, true, (bool)hello["password"]));
        }
        catch (Exception) { await UseServer(host, false, ""); }
    }

    async Task UseServer(string host, bool managed, string password)
    {
        settings.Server = host; settings.Managed = managed; settings.Password = Secret.Protect(password); settings.Save();
        Connect();
        byId.Clear(); rooms.Clear(); delays.Clear(); offline.Clear(); groupsKey = null; seenAirName = seenName = reportedOs = null; seenBuffer = 0;
        Go("home");
        var audio = PrepareAudio();
        await Refresh();
        await audio;
    }

    bool preparing;
    async Task PrepareAudio()
    {
        preparing = true;
        try
        {
            await LoadDevices();
            if (settings.Playing) await StartAudio();
        }
        finally { preparing = false; }
    }

    // ---------- aggiornamento della finestra ----------
    public async Task Refresh()
    {
        if (refreshing || backend == null || page == "welcome") return;
        refreshing = true;
        var current = backend;
        try
        {
            var s = await current.State();
            if (current != backend) return;
            state = s;
            Render();
            await ShowCover();
        }
        catch (AuthException) { pending = new Found(settings.Server, settings.Server, true, true); Go("welcome"); F<Border>("PasswordCard").IsVisible = true; }
        catch (Exception) { Offline(); }
        finally { refreshing = false; }
    }

    void Offline()
    {
        state = null;
        ShowPresence();
        F<Avalonia.Controls.Shapes.Ellipse>("Dot").Fill = Brush.Parse("#F07575");
        F<TextBlock>("ServerName").Text = T("Unreachable");
        foreach (var r in rooms) r.Connected = false;
        ShowMine();
    }

    void Render()
    {
        var s = state;
        F<Avalonia.Controls.Shapes.Ellipse>("Dot").Fill = Brush.Parse(s.Running ? "#5DBF93" : "#98A1B0");
        F<TextBlock>("ServerName").Text = s.Host;
        F<TextBlock>("SettingsServer").Text = $"{s.Host} · {settings.Server}";

        var t = s.Track;
        var casting = s.Cast?.Active == true;
        var from = casting ? string.IsNullOrEmpty(s.Cast.App) ? T("FromApp") : string.Format(T("FromNamed"), s.Cast.App)
            : s.Radio?.Playing != null ? T("FromRadio") : s.Bluetooth?.Device != null ? T("FromBt") : t != null ? T("Playing") : null;
        var other = t != null ? null : from;
        F<TextBlock>("Source").Text = from ?? "";
        F<Border>("SourcePill").IsVisible = from != null;
        var timed = t != null && t.Duration > 0;
        F<Grid>("Progress").IsVisible = timed;
        if (timed)
        {
            F<ProgressBar>("Elapsed").Value = 100 * Math.Clamp(t.Position / t.Duration, 0, 1);
            F<TextBlock>("TimeNow").Text = Clock(t.Position);
            F<TextBlock>("TimeEnd").Text = Clock(t.Duration);
        }
        F<Canvas>("CoverArt").IsVisible = t != null;
        F<PathIcon>("IdleIcon").IsVisible = t == null;
        F<TextBlock>("TrackTitle").Text = t != null ? t.Title ?? "—" : other == null ? T("Idle") : s.Bluetooth?.Device ?? s.Radio?.Playing?.Name ?? "—";
        F<TextBlock>("TrackArtist").Text = t == null ? other != null ? "" : string.Format(T("IdleSub"), s.AirplayName ?? "RoomCast") : string.Join(" — ", new[] { t.Artist, t.Album }.Where(x => !string.IsNullOrEmpty(x)));
        var key = t?.Title + "|" + t?.Artist;
        if (t?.Title != null && trackKey != null && key != trackKey && settings.Notify && !IsActive) Toast.Show(t.Title, t.Artist, F<Image>("CoverImage").Source as Bitmap);
        trackKey = key;

        ShowPresence();
        ShowSources();
        RenderGroups();
        var zone = s.Groups.FirstOrDefault(z => z.Name == settings.Group);
        var shown = s.Clients.Where(c => zone == null || zone.Rooms.Contains(c.Id)).ToList();
        Sync(rooms, shown.Where(c => c.Connected).ToList());
        Sync(offline, shown.Where(c => !c.Connected).ToList());
        F<StackPanel>("OfflineBox").IsVisible = offline.Count > 0;
        Sync(delays, s.Clients.Where(c => c.Connected).ToList());
        if (DateTime.Now > groupHold)
        {
            var up = shown.Where(c => c.Connected).ToList();
            var avg = up.Count == 0 ? 0 : (int)Math.Round(up.Average(c => c.Volume));
            F<Slider>("GroupSlider").Value = avg;
            F<TextBlock>("GroupLabel").Text = avg + "%";
        }
        // il motore beta non manda l'host: per quei client "mio" si riconosce dall'id, che di default è il nome del PC
        var me = s.Clients.Where(c => c.Host != null ? string.Equals(c.Host, Environment.MachineName, StringComparison.OrdinalIgnoreCase) : string.Equals(c.Id, Environment.MachineName, StringComparison.OrdinalIgnoreCase)).OrderByDescending(c => c.Connected).FirstOrDefault();
        mine = me == null ? null : Vm(me);
        if (me != null && RealOs != null && me.Os != RealOs)
        {
            mine.Device = RealOs;
            var delayed = delays.FirstOrDefault(d => d.Id == me.Id);
            if (delayed != null) delayed.Device = RealOs;
            if (backend.Managed && reportedOs != me.Id) { reportedOs = me.Id; Do("device", me.Id, RealOs); }
        }
        ShowMine();

        F<TextBlock>("SrvState").Text = s.Running ? T("Running") : T("Stopped");
        F<Avalonia.Controls.Shapes.Ellipse>("SrvDot").Fill = Brush.Parse(s.Running ? "#5DBF93" : "#F07575");
        F<Button>("SrvStart").IsVisible = backend.Managed && !s.Running;
        F<Button>("SrvStop").IsVisible = F<Button>("SrvRestart").IsVisible = backend.Managed && s.Running;
        F<Grid>("ServerCards").IsVisible = backend.Managed;
        F<Border>("NameCard").IsVisible = F<Border>("CountCard").IsVisible = backend.Managed;
        F<ToggleSwitch>("SrvTelemetry").IsChecked = s.Telemetry;
        if (s.TelemetryNotice && !countAsked && IsVisible && !F<Border>("Dialog").IsVisible) AskCount();
        if (s.Host != seenName) { seenName = s.Host; F<TextBox>("SrvNameBox").Text = s.Host; }
        F<StackPanel>("Unmanaged").IsVisible = !backend.Managed;
        var up2 = TimeSpan.FromSeconds(s.Uptime);
        F<TextBlock>("SrvUptime").Text = s.Uptime <= 0 ? "—" : up2.Days > 0 ? $"{up2.Days} {T("DayShort")} {up2.Hours} h" : $"{up2.Hours} h {up2.Minutes} min";
        F<TextBlock>("SrvRooms").Text = s.Clients.Count(c => c.Connected).ToString();
        F<TextBlock>("SrvVersion").Text = string.IsNullOrEmpty(s.Snapcast) ? "—" : s.Snapcast;
        F<TextBlock>("SrvAddress").Text = settings.Server;
        // i campi si aggiornano solo se il valore è cambiato sul server (anche dal sito), non mentre li modifichi
        if (s.AirplayName != seenAirName) { seenAirName = s.AirplayName; F<TextBox>("AirName").Text = s.AirplayName; }
        if (s.Buffer != seenBuffer) { seenBuffer = s.Buffer; F<Slider>("BufferSlider").Value = s.Buffer; }
    }

    RoomVm Vm(Room r)
    {
        if (!byId.TryGetValue(r.Id, out var v)) byId[r.Id] = v = new RoomVm { Id = r.Id };
        v.Update(r, T("Offline"), T("Muted"));
        return v;
    }

    void Sync(ObservableCollection<RoomVm> list, List<Room> source)
    {
        var wanted = source.Select(Vm).ToList();
        for (var i = list.Count - 1; i >= 0; i--) if (!wanted.Contains(list[i])) list.RemoveAt(i);
        for (var i = 0; i < wanted.Count; i++)
        {
            var at = list.IndexOf(wanted[i]);
            if (at < 0) list.Insert(i, wanted[i]); else if (at != i && active == null) list.Move(at, i);
        }
    }

    // Lo sfondo prende i colori della copertina, scuriti quanto basta per leggere il testo bianco.
    static readonly Color[] NoCover = { Color.Parse("#3B2F55"), Color.Parse("#1F3A4D"), Color.Parse("#4A2C33") };

    void Tint(Bitmap cover) => F<Backdrop>("Backdrop").Show(Palette(cover));

    static Color[] Palette(Bitmap cover)
    {
        if (cover == null) return NoCover;
        try
        {
            using var small = cover.CreateScaledBitmap(new PixelSize(12, 12));
            var data = new byte[12 * 12 * 4];
            var pin = GCHandle.Alloc(data, GCHandleType.Pinned);
            try { small.CopyPixels(new PixelRect(0, 0, 12, 12), pin.AddrOfPinnedObject(), data.Length, 12 * 4); }
            finally { pin.Free(); }
            var rgba = small.Format == Avalonia.Platform.PixelFormat.Rgba8888;
            var all = Enumerable.Range(0, 144).Select(i => Color.FromRgb(data[i * 4 + (rgba ? 0 : 2)], data[i * 4 + 1], data[i * 4 + (rgba ? 2 : 0)]))
                // prima i colori vivi: il nero e il grigio di una copertina non dicono niente
                .OrderByDescending(c => { double max = Math.Max(c.R, Math.Max(c.G, c.B)), min = Math.Min(c.R, Math.Min(c.G, c.B)); return (max - min) * 1.5 + max * 0.25; })
                .ToList();
            var picked = new List<Color>();
            foreach (var c in all)
            {
                if (picked.All(p => Math.Abs(p.R - c.R) + Math.Abs(p.G - c.G) + Math.Abs(p.B - c.B) > 70)) picked.Add(c);
                if (picked.Count == 3) break;
            }
            return picked.Select(Readable).ToArray();
        }
        catch (Exception) { return NoCover; }
    }

    static Color Readable(Color c)
    {
        var light = 0.2126 * c.R + 0.7152 * c.G + 0.0722 * c.B;
        var k = light > 105 ? 105 / light : light < 36 ? 36 / Math.Max(light, 12) : 1;
        byte S(byte v) => (byte)Math.Clamp(v * k, 0, 255);
        return Color.FromRgb(S(c.R), S(c.G), S(c.B));
    }

    static string Clock(double seconds) => TimeSpan.FromSeconds(Math.Max(0, seconds)).ToString(@"m\:ss");

    async Task ShowCover()
    {
        var key = state?.Track?.Cover;
        if (key == coverKey) return;
        coverKey = key;
        var data = key == null ? null : await backend.Cover();
        var image = F<Image>("CoverImage");
        try { image.Source = data == null ? null : new Bitmap(new MemoryStream(data)); }
        catch (Exception) { image.Source = null; }
        Tint(image.Source as Bitmap);
    }

    // ---------- comandi ----------
    static Slider SliderOf(object source) => (source as Visual)?.FindAncestorOfType<Slider>(true);

    void Hold(Slider s)
    {
        if (s?.Tag is "group") groupHold = DateTime.Now.AddMinutes(1);
        else if (s?.Tag is "pc" && mine != null) mine.HoldUntil = DateTime.Now.AddMinutes(1);
        else if (s?.DataContext is RoomVm r) r.HoldUntil = DateTime.Now.AddMinutes(1);
    }

    void StartLive()
    {
        groupBase = null;
        if (active == null) return;
        liveSent = (int)Math.Round(active.Value);
        liveTimer.Start();
    }

    void Live()
    {
        if (active == null) { liveTimer.Stop(); return; }
        var v = (int)Math.Round(active.Value);
        if (v == liveSent) return;
        liveSent = v;
        Commit(active);
        Hold(active); // finché il tasto è giù, il server non deve riportare indietro il cursore
    }

    void Commit(Slider s)
    {
        var v = (int)Math.Round(s.Value);
        switch (s.Tag as string)
        {
            case "group":
                groupHold = DateTime.Now.AddSeconds(2);
                F<TextBlock>("GroupLabel").Text = v + "%";
                // sposta tutte della stessa quantità: le differenze tra le stanze restano
                var up = rooms.Where(r => r.Connected).ToList();
                if (up.Count == 0) break;
                // i valori di partenza restano fissi per tutto il trascinamento, anche arrivando a 0 o 100
                if (groupBase == null) { groupBase = up.ToDictionary(r => r.Id, r => r.Volume); groupAvg = (int)Math.Round(up.Average(r => r.Volume)); }
                foreach (var r in up)
                {
                    if (!groupBase.TryGetValue(r.Id, out var from)) continue;
                    var to = Math.Clamp(from + v - groupAvg, 0, 100);
                    if (to != r.Volume) Send("volume", r, to);
                }
                if (active == null) groupBase = null;
                break;
            case "pc" when mine != null: Send("volume", mine, v); break;
            case "room" when s.DataContext is RoomVm r: Send("volume", r, v); break;
            case "delay" when s.DataContext is RoomVm d: Send("latency", d, v); break;
        }
    }

    void Send(string action, RoomVm r, object value)
    {
        r.HoldUntil = DateTime.Now.AddSeconds(2);
        if (action == "volume") { r.Volume = (int)value; r.Label = r.Muted ? T("Muted") : r.Volume + "%"; }
        if (action == "mute") { r.Muted = (bool)value; r.Label = r.Muted ? T("Muted") : r.Volume + "%"; }
        if (action == "latency") r.Latency = (int)value;
        ShowMine();
        Do(action, r.Id, value);
    }

    // una richiesta per volta per ogni comando: se ne arrivano altre, parte solo l'ultima
    async void Do(string action, string id, object value)
    {
        if (backend == null) return;
        var key = action + "/" + id;
        queued[key] = value;
        if (!sending.Add(key)) return;
        try { while (queued.Remove(key, out var next)) await backend.Act(action, id, next); }
        catch (Exception x) { queued.Remove(key); Say(x.Message); }
        finally { sending.Remove(key); }
    }

    string seenSources;

    void ShowSources()
    {
        var s = state;
        var has = backend.Managed && s.Radio != null;
        F<Button>("NavSources").IsVisible = has;
        if (!has) { if (page == "sources") Go("home"); return; }
        var radio = s.Radio; var bt = s.Bluetooth ?? new BluetoothState();
        F<TextBlock>("RadioNow").Text = radio.Unavailable ?? radio.Playing?.Name ?? T("RadioIdle");
        F<Button>("RadioStop").IsVisible = radio.Playing != null;
        F<DockPanel>("RadioSearchRow").IsVisible = radio.Unavailable == null;
        F<TextBlock>("BtStatus").Text = bt.Unavailable ?? (bt.Pairing > 0 ? $"{T("Pairing")} ({bt.Pairing} s)" : !bt.Enabled ? T("Off") : bt.Device ?? T("BtWait"));
        F<Button>("BtPair").IsVisible = F<Button>("BtSwitch").IsVisible = bt.Unavailable == null;
        F<Button>("BtSwitch").Content = bt.Enabled ? T("TurnOff") : T("TurnOn");
        var key = App.Lang + radio.Playing?.Url + "|" + string.Join("|", radio.Stations.Select(x => x.Url + x.Name));
        if (key == seenSources) return;      // i pulsanti si rifanno solo se è cambiato qualcosa
        seenSources = key;
        var list = F<WrapPanel>("Favorites");
        list.Children.Clear();
        foreach (var station in radio.Stations)
        {
            var b = new Button { Content = station.Name, Margin = new Thickness(0, 0, 8, 8) };
            if (station.Url == radio.Playing?.Url) b.Classes.Add("primary");
            b.Click += (_, _) => Play(station);
            var remove = new MenuItem { Header = T("Remove") };
            remove.Click += (_, _) => Do("stations", null, state.Radio.Stations.Where(x => x.Url != station.Url).Select(x => new { name = x.Name, url = x.Url }).ToList());
            b.ContextMenu = new ContextMenu { Items = { remove } };
            list.Children.Add(b);
        }
    }

    async void Play(Station station)
    {
        if (backend is not RoomCastBackend server) return;
        if (!state.SourcesReady) Say(T("FirstUse"));
        try { await server.Play(station); }
        catch (Exception x) { Say(x.Message); }
    }

    async void FindRadio()
    {
        if (backend is not RoomCastBackend server) return;
        var results = F<StackPanel>("RadioResults");
        try
        {
            var found = await server.SearchRadio(F<TextBox>("RadioQuery").Text ?? "");
            results.Children.Clear();
            if (found.Count == 0) results.Children.Add(new TextBlock { Text = T("NoStation") });
            foreach (var station in found)
            {
                var play = new Button { Content = station.Name, HorizontalAlignment = HorizontalAlignment.Stretch, HorizontalContentAlignment = HorizontalAlignment.Left };
                play.Click += (_, _) => Play(station);
                var keep = new Button { Content = T("Save"), Margin = new Thickness(8, 0, 0, 0) };
                keep.Click += (_, _) => { keep.IsEnabled = false; Do("stations", null, state.Radio.Stations.Where(x => x.Url != station.Url).Append(station).Select(x => new { name = x.Name, url = x.Url }).ToList()); };
                DockPanel.SetDock(keep, Dock.Right);
                results.Children.Add(new DockPanel { Children = { keep, play } });
            }
        }
        catch (Exception x) { Say(x.Message); }
    }

    void Server(string op, bool confirm)
    {
        if (confirm) Confirm(() => Do("service", null, op)); else Do("service", null, op);
    }

    void RoomClick(object sender, RoutedEventArgs e)
    {
        if (e.Source is not Button { DataContext: RoomVm r } b) return;
        if (b.Tag is "mute") Send("mute", r, !r.Muted);
        if (b.Tag is "rename")
            Ask(T("Rename"), "", r.Name, null, false, T("Save"), ok =>
            {
                if (!ok) return;
                var name = (F<TextBox>("DialogInput").Text ?? "").Trim();
                if (name.Length > 0) r.Name = name;
                Do("rename", r.Id, name);
            });
    }

    public void Hotkey(int id)
    {
        if (id == 4) { ShowUp(); return; }
        if (mine == null) return;
        if (id == 3) Send("mute", mine, !mine.Muted);
        else Send("volume", mine, Math.Clamp(mine.Volume + (id == 1 ? 5 : -5), 0, 100));
    }

    // ---------- gruppi ----------
    void RenderGroups()
    {
        var key = settings.Group + "|" + App.Lang + "|" + string.Join(";", state.Groups.Select(z => z.Name + ":" + string.Join(",", z.Rooms)));
        if (key == groupsKey) return;
        groupsKey = key;
        var panel = F<WrapPanel>("Groups");
        panel.Children.Clear();
        Button Chip(string text, bool on)
        {
            var b = new Button { Content = text, Classes = { "chip" }, Margin = new Thickness(0, 0, 8, 0) };
            b.Classes.Set("on", on);
            panel.Children.Add(b);
            return b;
        }
        void Select(string name) { settings.Group = name; settings.Save(); if (state != null) Render(); }
        var zone = state.Groups.FirstOrDefault(z => z.Name == settings.Group);
        Chip(T("AllHome"), zone == null).Click += (_, _) => Select("");
        foreach (var z in state.Groups)
        {
            var g = z;
            var chip = Chip(g.Name, g == zone);
            chip.Click += (_, _) => Select(g.Name);
            chip.DoubleTapped += (_, _) => EditGroup(g);
        }
        Chip("+ " + T("NewGroup"), false).Click += (_, _) => EditGroup(null);
    }

    void EditGroup(Zone zone)
    {
        if (state == null) return;
        var checks = state.Clients.Select(c => new CheckBox { Content = c.Name, Tag = c.Id, IsChecked = zone?.Rooms.Contains(c.Id) == true }).ToList();
        Ask(T("GroupName"), T("GroupRooms"), zone?.Name ?? "", checks, zone != null, T("Save"), ok =>
        {
            var groups = state?.Groups.Where(z => z != zone).ToList();
            if (groups == null) return;
            if (ok)
            {
                var name = (F<TextBox>("DialogInput").Text ?? "").Trim();
                var ids = checks.Where(c => c.IsChecked == true).Select(c => (string)c.Tag).ToList();
                if (name.Length == 0 || ids.Count == 0) return;
                groups.Add(new Zone { Name = name, Rooms = ids });
                settings.Group = name;
            }
            settings.Save();
            state.Groups = groups;
            Do("groups", null, groups);
            Render();
        });
    }

    // ---------- finestre di conferma ----------
    void Ask(string title, string text, string input, List<CheckBox> checks, bool delete, string ok, Action<bool> done)
    {
        F<TextBlock>("DialogTitle").Text = title;
        F<TextBlock>("DialogText").Text = text;
        F<TextBlock>("DialogText").IsVisible = text.Length > 0;
        F<TextBox>("DialogInput").IsVisible = input != null;
        F<TextBox>("DialogInput").Text = input ?? "";
        var panel = F<StackPanel>("DialogChecks");
        panel.Children.Clear();
        if (checks != null) panel.Children.AddRange(checks);
        F<Button>("DialogDelete").IsVisible = delete;
        F<Button>("DialogOk").Content = ok;
        dialogDone = done;
        F<Border>("Dialog").IsVisible = true;
    }
    void CloseDialog(bool ok)
    {
        F<Border>("Dialog").IsVisible = false;
        var done = dialogDone;
        dialogDone = null;
        done?.Invoke(ok);
    }
    void Confirm(Action action) => Ask(T("ConfirmTitle"), T("ConfirmText"), null, null, false, "OK", ok => { if (ok) action(); });

    async void Say(string text)
    {
        F<TextBlock>("MessageText").Text = text;
        F<Border>("Message").IsVisible = true;
        await Task.Delay(4500);
        if (F<TextBlock>("MessageText").Text == text) F<Border>("Message").IsVisible = false;
    }

    // ---------- audio di questo computer ----------
    async Task LoadDevices()
    {
        try { devices = await Player.Devices(); }
        catch (Exception x) { Say(x.Message); devices = new(); }
        loadingDevices = true;
        var box = F<ComboBox>("OutputBox");
        var items = new List<string> { T("DefaultOut") };
        var usable = devices.Where(d => d.Id != "default").ToList();
        items.AddRange(usable.Select(d => d.Name));
        box.ItemsSource = items;
        var at = usable.FindIndex(d => d.Id == settings.Device);
        if (at < 0) at = usable.FindIndex(d => d.Name == settings.DeviceName);
        box.SelectedIndex = at + 1;
        loadingDevices = false;
    }

    async Task PickDevice()
    {
        if (loadingDevices) return;
        var i = F<ComboBox>("OutputBox").SelectedIndex;
        var usable = devices.Where(d => d.Id != "default").ToList();
        if (i < 0 || i > usable.Count) return;
        settings.Device = i == 0 ? "" : usable[i - 1].Id;
        settings.DeviceName = i == 0 ? "" : usable[i - 1].Name;
        settings.Save();
        if (settings.Playing) await StartAudio();
    }

    /// <summary>Solo per le schermate: mostra il PC come se stesse suonando.</summary>
    public void ShowDemoAudio()
    {
        settings.Playing = true;
        loadingDevices = true;
        F<ComboBox>("OutputBox").ItemsSource = new[] { "Speakers (USB Audio)" };
        F<ComboBox>("OutputBox").SelectedIndex = 0;
        loadingDevices = false;
        F<TextBlock>("UpdateText").Text = string.Format(T("Current"), Updater.Current);
        ShowAudio();
    }

    async Task StartAudio()
    {
        if (starting || settings.Server == "") return;
        starting = true;
        var beta = settings.BetaEngine && settings.BetaTicket != "" && OperatingSystem.IsWindows();
        try
        {
            int? index = null;
            if (beta) await Player.EnsureBeta(settings.BetaTicket);
            else
            {
                await Player.Ensure();
                if (settings.Device != "")
                {
                    // il numero dell'uscita cambia tra un riavvio e l'altro: la cerco per id o nome
                    var list = await Player.Devices();
                    var d = list.FirstOrDefault(x => x.Id == settings.Device) ?? list.FirstOrDefault(x => x.Name == settings.DeviceName);
                    if (d == null) { player.Stop(); retryAt = DateTime.Now.AddSeconds(5); return; }
                    index = d.Index;
                }
            }
            if (!settings.Playing || quitting) return;
            player.Start(settings.Server.Split(':')[0], index, beta);
            audioError = false;
            retryAt = DateTime.MinValue;
        }
        catch (Exception x) { audioError = true; retryAt = DateTime.Now.AddSeconds(10); Say(x.Message); }
        finally { starting = false; ShowAudio(); }
    }

    async Task Watch()
    {
        if (!settings.Playing || preparing || starting || player.Running || settings.Server == "" || page == "welcome") return;
        if (retryAt == DateTime.MinValue)
        {
            audioError = true;
            retryAt = DateTime.Now.AddSeconds(5);
            if (player.LastError != "") Say(player.LastError);
            ShowAudio();
        }
        else if (DateTime.Now >= retryAt) await StartAudio();
    }

    void ShowAudio()
    {
        var button = F<Button>("AudioButton");
        button.Content = settings.Playing ? T("Stop") : T("StartAudio");
        button.Classes.Set("primary", !settings.Playing);
        ShowMine();
    }

    void ShowMine()
    {
        var on = mine is { Connected: true };
        F<TextBlock>("PcName").Text = on ? mine.Name : !settings.Playing ? T("AudioOff") : audioError ? T("AudioError") : T("Waiting");
        F<Slider>("PcSlider").IsEnabled = F<Button>("PcMute").IsEnabled = on;
        if (mine != null && active?.Tag is not "pc") F<Slider>("PcSlider").Value = mine.Volume;
        F<TextBlock>("PcLabel").Text = on ? mine.Volume + "%" : "—";
        F<PathIcon>("PcMuteIcon").Foreground = on && mine.Muted ? Brush.Parse("#E0AC4C") : Brush.Parse("#ECEEF2");
    }

    // ---------- impostazioni e finestra ----------
    void SetupSettings()
    {
        var auto = F<ToggleSwitch>("SetAutostart");
        if (Store.Packaged)
        {
            auto.IsVisible = false;
            var startup = F<Button>("StartupSettings");
            startup.IsVisible = true;
            startup.Click += (_, _) => Process.Start(new ProcessStartInfo("ms-settings:startupapps") { UseShellExecute = true });
        }
        else if (OperatingSystem.IsWindows()) { auto.IsChecked = Install.Autostart; auto.IsCheckedChanged += (_, _) => { if (OperatingSystem.IsWindows()) Install.Autostart = auto.IsChecked == true; }; }
        else auto.IsEnabled = false;
        var tray = F<ToggleSwitch>("SetCloseTray");
        tray.IsChecked = settings.CloseToTray;
        tray.IsCheckedChanged += (_, _) => { settings.CloseToTray = tray.IsChecked == true; settings.Save(); };
        var notify = F<ToggleSwitch>("SetNotify");
        notify.IsChecked = settings.Notify;
        notify.IsCheckedChanged += (_, _) => { settings.Notify = notify.IsChecked == true; settings.Save(); };
        var presence = F<ToggleSwitch>("SetDiscord");
        var buttons = F<ToggleSwitch>("SetDiscordButtons");
        F<StackPanel>("DiscordRows").IsVisible = DiscordPresence.ClientId.Length > 0;
        presence.IsChecked = settings.Discord;
        buttons.IsChecked = settings.DiscordButtons;
        buttons.IsEnabled = settings.Discord;
        presence.IsCheckedChanged += (_, _) => { buttons.IsEnabled = settings.Discord = presence.IsChecked == true; settings.Save(); ShowPresence(); };
        buttons.IsCheckedChanged += (_, _) => { settings.DiscordButtons = buttons.IsChecked == true; settings.Save(); ShowPresence(); };
        var lang = F<ComboBox>("LangBox");
        lang.SelectedIndex = App.Lang == "it" ? 0 : 1;
        lang.SelectionChanged += (_, _) =>
        {
            App.SetLanguage(lang.SelectedIndex == 0 ? "it" : "en");
            settings.Language = App.Lang; settings.Save();
            groupsKey = null;
            ShowAudio();
            if (state != null) Render();
            ShowUpdateText();
        };
        F<Border>("BetaCard").IsVisible = OperatingSystem.IsWindows();
        ShowBeta();
        F<Button>("BetaUnlockButton").Click += async (_, _) => await UnlockBeta();
        F<Button>("BetaRequestButton").Click += (_, _) =>
        {
            // il codice si chiede con /beta nel server Discord, non più sul sito
            try { Process.Start(new ProcessStartInfo("https://discord.gg/CVdWTMRxrd") { UseShellExecute = true }); } catch { }
        };
        F<ToggleSwitch>("SetBetaEngine").IsCheckedChanged += async (_, _) =>
        {
            if (loadingBeta) return;
            var toggle = F<ToggleSwitch>("SetBetaEngine");
            // disabilitato subito, non solo dentro FollowBetaInstall: altrimenti due tocchi veloci
            // fanno partire due richieste sovrapposte (es. un'installazione mentre parte anche
            // la disinstallazione), e il server finisce per lamentarsi di cose senza senso
            toggle.IsEnabled = false;
            settings.BetaEngine = toggle.IsChecked == true;
            settings.Save();
            F<TextBlock>("LogoBetaTag").IsVisible = settings.BetaEngine;
            // il server scarica e installa (o disinstalla) da solo il motore quando si gira l'interruttore:
            // seguo lo stato vero (beta-install.json sul server) invece di aspettare alla cieca
            if (backend is RoomCastBackend rc)
            {
                try
                {
                    // il codice sbloccato resta solo qui finché non lo si manda: se un giro
                    // precedente non è arrivato (server spento, rete, ecc.) il server non lo sa
                    // ancora, e l'utente non deve riscriverlo da capo solo perché ce l'ha già
                    if (settings.BetaEngine && settings.BetaTicket != "")
                        try { await rc.Act("betaUnlock", value: settings.BetaTicket); } catch { /* ci prova comunque sotto */ }
                    await rc.Act("betaEngine", value: settings.BetaEngine); await FollowBetaInstall(rc);
                }
                catch (IOException x)
                {
                    // il server ha rifiutato (es. codice non valido): non può restare "beta" in
                    // vista se sul server è rimasto tutto com'era, altrimenti è di nuovo il
                    // problema di partenza, client e server che dicono cose diverse
                    settings.BetaEngine = !settings.BetaEngine;
                    settings.Save();
                    loadingBeta = true;
                    toggle.IsChecked = settings.BetaEngine;
                    loadingBeta = false;
                    F<TextBlock>("LogoBetaTag").IsVisible = settings.BetaEngine;
                    Say(x.Message);
                }
                catch { /* il server può essere spento: si riprova al prossimo giro, il toggle resta com'è */ }
                finally { toggle.IsEnabled = true; }
            }
            else toggle.IsEnabled = true;
            if (settings.Playing) await StartAudio();
        };
        ShowUpdateText();
    }

    static readonly Dictionary<string, (int Step, string Key)> BetaStages = new()
    {
        ["downloading"] = (0, "BetaDownloading"),
        ["installing"] = (1, "BetaInstallingMsg"),
        ["uninstalling"] = (1, "BetaUninstalling"),
        ["restarting"] = (2, "BetaRestarting"),
    };

    async Task FollowBetaInstall(RoomCastBackend rc)
    {
        var panel = F<StackPanel>("BetaProgressPanel");
        var bar = F<ProgressBar>("BetaProgressBar");
        var text = F<TextBlock>("BetaProgressText");
        var toggle = F<ToggleSwitch>("SetBetaEngine");
        panel.IsVisible = true;
        toggle.IsEnabled = false;
        bar.Value = 0;
        try
        {
            // il server riavvia se stesso durante l'installazione/disinstallazione: il poll tollera
            // qualche richiesta fallita nel mezzo invece di arrendersi alla prima
            var misses = 0;
            for (var i = 0; i < 40 && misses < 6; i++)
            {
                await Task.Delay(1500);
                BetaInstallStatus st;
                try { st = (await rc.State()).BetaInstall; misses = 0; }
                catch { misses++; continue; }
                if (st == null) continue;
                if (BetaStages.TryGetValue(st.State, out var stage)) { bar.Value = stage.Step; text.Text = T(stage.Key); continue; }
                if (st.State == "done")
                {
                    // non ci si fida solo del "fatto" del server: si ricontrolla davvero che sia operativo
                    bar.Value = 3;
                    text.Text = T("BetaChecking");
                    try
                    {
                        var ok = (await rc.State()).BetaEngineOn == settings.BetaEngine;
                        Say(ok ? T("BetaDone") : T("BetaError"));
                    }
                    catch { Say(T("BetaDone")); }
                    return;
                }
                if (st.State == "error") { Say(st.Message != "" ? st.Message : T("BetaError")); return; }
            }
        }
        finally
        {
            panel.IsVisible = false;
            toggle.IsEnabled = true;
        }
    }

    bool loadingBeta;
    void ShowBeta()
    {
        var locked = settings.BetaTicket == "";
        F<DockPanel>("BetaLockedRow").IsVisible = locked;
        F<Button>("BetaRequestButton").IsVisible = locked;
        F<StackPanel>("BetaUnlockedRow").IsVisible = !locked;
        loadingBeta = true;
        F<ToggleSwitch>("SetBetaEngine").IsChecked = settings.BetaEngine;
        loadingBeta = false;
        F<TextBlock>("LogoBetaTag").IsVisible = !locked && settings.BetaEngine;
    }

    async Task UnlockBeta()
    {
        var box = F<TextBox>("BetaCodeBox");
        var button = F<Button>("BetaUnlockButton");
        button.IsEnabled = false;
        try
        {
            settings.BetaTicket = await Beta.Redeem(box.Text ?? "", settings);
            settings.BetaTester = true;  // resta vero anche se poi si svuota il codice: non deve ribloccare gli aggiornamenti beta
            settings.Save();
            box.Text = "";
            ShowBeta();
            // stesso biglietto: sblocca anche il server collegato, se gestito da RoomCast
            if (backend is RoomCastBackend rc) { try { await rc.Act("betaUnlock", value: settings.BetaTicket); } catch { /* il server può essere spento: si riprova al prossimo sblocco */ } }
        }
        catch (Exception x) { Say(x.Message); }
        finally { button.IsEnabled = true; }
    }

    readonly DiscordPresence discord = new();
    bool countAsked;

    void AskCount()
    {
        countAsked = true;
        // "Va bene" lo lascia acceso, "Annulla" diventa "Spegni" per questa sola finestra
        var cancel = F<Button>("DialogCancel");
        var label = cancel.Content;
        void Off(object sender, Avalonia.Interactivity.RoutedEventArgs e) { Do("telemetry", null, false); Restore(); }
        void Restore() { cancel.Click -= Off; cancel.Content = label; }
        Ask(T("CountTitle"), T("CountNotice"), null, null, false, T("CountKeep"), ok => { if (ok) Do("telemetry", null, true); Restore(); });
        F<TextBlock>("DialogText").TextWrapping = TextWrapping.Wrap;
        cancel.Content = T("CountOff");
        cancel.Click += Off;
    }

    void ShowPresence() => _ = discord.Update(settings.Discord ? state?.Track : null, settings.DiscordButtons);

    void ShowUpdateText()
    {
        var betaTag = update is { Beta: true } ? T("BetaTag") : "";
        F<TextBlock>("UpdateText").Text = Updater.Repository.Length == 0 ? string.Format(T("NoRepo"), Updater.Current)
            : update != null ? string.Format(T("NewVersion"), update.Version) + betaTag + " · " + T("Level" + update.Level) : string.Format(T("Current"), Updater.Current);
        F<Button>("UpdateButton").Content = update != null ? T("Details") : T("Check");
        var badge = F<Button>("UpdateBadge");
        badge.IsVisible = update != null;
        if (update != null) badge.Content = T("Level" + update.Level) + " " + update.Version + betaTag;
    }

    async Task CheckUpdate(bool asked)
    {
        nextCheck = DateTime.Now.AddHours(6);
        try
        {
            if (backend is RoomCastBackend rc)
            {
                var server = await rc.ServerUpdate();
                F<Border>("SrvUpdateCard").IsVisible = server != null;
                if (server is { } u) F<TextBlock>("SrvUpdateText").Text = string.Format(T("ServerNewVersion"), u.version);
            }
        }
        catch (Exception) { /* il server può essere spento: si riprova al prossimo giro */ }
        try
        {
            var found = await Updater.Check(settings.BetaTester, settings.BetaTicket);
            var first = found != null && found.Version != update?.Version;
            update = found;
            ShowUpdateText();
            // ogni versione nuova si presenta con un popup; quelli obbligatori portano anche la finestra in primo piano
            if (update != null && (first || Mandatory)) { ShowUpdate(); if (Mandatory) ShowUp(); }
        }
        catch (Exception x) { if (asked) Say(x.Message); }
    }

    // dallo Store non si blocca: la versione nuova potrebbe non essere ancora arrivata lì; le beta non obbligano mai
    bool Mandatory => !Store.Packaged && update is { Level: >= Level.Hotfix, Beta: false };

    public void ShowUpdate()
    {
        if (update == null) return;
        F<TextBlock>("UpdateTagText").Text = T("Level" + update.Level).ToUpperInvariant();
        F<Border>("UpdateTag").Background = Brush.Parse(update.Level switch { Level.Breaking => "#F07575", Level.Hotfix => "#F2955A", Level.Fix => "#E0AC4C", _ => "#5DBF93" });
        F<TextBlock>("UpdateTitle").Text = (Mandatory ? string.Format(T("Required"), update.Version) : string.Format(T("NewVersion"), update.Version)) + (update.Beta ? T("BetaTag") : "");
        F<TextBlock>("UpdateNotes").Text = update.Notes;
        F<Button>("UpdateLater").IsVisible = !Mandatory;
        F<Button>("UpdateNow").IsEnabled = true;
        F<Border>("UpdateOverlay").IsVisible = true;
    }

    /// <summary>Solo per le schermate.</summary>
    public void ShowDemoUpdate()
    {
        update = new Release("0.4.0", Level.Feature, T("DemoNotes"), null, null);
        ShowUpdateText();
        ShowUpdate();
    }

    async Task InstallUpdate()
    {
        F<Button>("UpdateNow").IsEnabled = false;
        F<TextBlock>("UpdateNotes").Text = T("Downloading");
        try
        {
            if (Store.Packaged) Process.Start(new ProcessStartInfo(Store.Page) { UseShellExecute = true });
            else if (OperatingSystem.IsWindows()) await Updater.Apply(update);
            else Process.Start(new ProcessStartInfo($"https://github.com/{Updater.Repository}/releases/latest") { UseShellExecute = true });
        }
        catch (Exception x) { F<TextBlock>("UpdateNotes").Text = x.Message; F<Button>("UpdateNow").IsEnabled = true; }
    }

    public void Go(string name)
    {
        page = name;
        F<Radar>("Radar").Active = name == "welcome";
        F<Button>("BackButton").IsVisible = name == "welcome" && settings.Server != "";
        foreach (var p in new[] { "Home", "Sources", "Server", "Settings", "Welcome" })
        {
            F<Control>("Page" + p).IsVisible = p.ToLower() == name;
            this.FindControl<Button>("Nav" + p)?.Classes.Set("on", p.ToLower() == name);
        }
    }

    public void ShowUp() { Show(); WindowState = WindowState.Normal; Activate(); }

    public void Quit()
    {
        if (quitting) return;
        quitting = true;
        timer.Stop();
        F<Radar>("Radar").Active = false;
        player.Dispose();
        Close();
        discord.Dispose();
        Quitting?.Invoke();
    }
}
