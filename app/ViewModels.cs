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
    public DateTime HoldUntil;
    string name, device, label; int volume, latency; bool muted, connected; IBrush muteBrush = Normal; double opacity = 1;

    public string Name { get => name; set => Set(ref name, value); }
    public string Device { get => device; set => Set(ref device, value); }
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
