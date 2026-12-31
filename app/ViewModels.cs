using System;
using System.ComponentModel;
using System.Runtime.CompilerServices;
using Avalonia.Media;
using RoomCast.Core;

namespace RoomCast;

public class Bindable : INotifyPropertyChanged
{
    public event PropertyChangedEventHandler PropertyChanged;
    protected void Set<T>(ref T field, T value, [CallerMemberName] string name = null)
    {
        if (Equals(field, value)) return;
        field = value;
        PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(name));
    }
}

public class RoomVm : Bindable
{
    static readonly IBrush Normal = Brush.Parse("#98A1B0"), Accent = Brush.Parse("#E0AC4C");
    public string Id { get; init; }
    // l'icona dice che apparecchio è la stanza: computer, telefono o cassa
    static readonly Geometry Computer = Geometry.Parse("M3 4h18v12H3z M5 6v8h14V6z M9 18h6v2H9z"),
        Phone = Geometry.Parse("M7 2h10v20H7z M9 5v13h6V5z"),
        Speaker = Geometry.Parse("M6 2h12v20H6z M12 5a2 2 0 1 0 0.01 0z M12 11a4.5 4.5 0 1 0 0.01 0z M12 13.5a2 2 0 1 1 -0.01 0z");
    Geometry icon = Speaker;
    public Geometry Icon { get => icon; set => Set(ref icon, value); }
    static Geometry IconFor(string os) => os == null ? Speaker
        : os.Contains("Windows") || os.Contains("mac", StringComparison.OrdinalIgnoreCase) ? Computer
        : os.Contains("Android") || os.Contains("iOS") || os.Contains("iPhone") ? Phone : Speaker;
    public DateTime HoldUntil;
    string name, device, label; int volume, latency; bool muted, connected; IBrush muteBrush = Normal; double opacity = 1;

    public string Name { get => name; set => Set(ref name, value); }
    public string Device { get => device; set { Set(ref device, value); Icon = IconFor(value); } }
    public string Label { get => label; set => Set(ref label, value); }
    public int Volume { get => volume; set => Set(ref volume, value); }
    public int Latency { get => latency; set { Set(ref latency, value); DelayLabel = (value > 0 ? "+" : "") + value + " ms"; } }
    string delayLabel = "0 ms";
    public string DelayLabel { get => delayLabel; set => Set(ref delayLabel, value); }
    public bool Muted { get => muted; set { Set(ref muted, value); MuteBrush = value ? Accent : Normal; } }
    public bool Connected { get => connected; set { Set(ref connected, value); Opacity = value ? 1 : 0.45; } }
    public IBrush MuteBrush { get => muteBrush; set => Set(ref muteBrush, value); }
    public double Opacity { get => opacity; set => Set(ref opacity, value); }

    public void Update(Room r, string offline, string muteWord)
    {
        Name = r.Name; Device = r.Os; Connected = r.Connected;
        if (DateTime.Now < HoldUntil) return;
        Volume = r.Volume; Muted = r.Muted; Latency = r.Latency;
        Label = !r.Connected ? offline : r.Muted ? muteWord : r.Volume + "%";
    }
}
