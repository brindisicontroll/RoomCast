using System;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Threading;

namespace RoomCast;

/// <summary>Piccolo avviso in basso a destra quando cambia il brano.</summary>
static class Toast
{
    static Window current;

    public static void Show(string title, string artist, Bitmap cover)
    {
        current?.Close();
        var text = new StackPanel
        {
            VerticalAlignment = Avalonia.Layout.VerticalAlignment.Center, Margin = new Thickness(12, 0),
            Children =
            {
                new TextBlock { Text = title, FontWeight = FontWeight.Bold, TextTrimming = TextTrimming.CharacterEllipsis, Width = 230 },
                new TextBlock { Text = artist, Classes = { "muted" }, Width = 230 }
            }
        };
        var row = new StackPanel { Orientation = Avalonia.Layout.Orientation.Horizontal, Margin = new Thickness(12) };
        if (cover != null) row.Children.Add(new Image { Source = cover, Width = 56, Height = 56 });
        row.Children.Add(text);
        var w = new Window
        {
            Width = 340, Height = 82, SystemDecorations = SystemDecorations.None, Topmost = true, ShowInTaskbar = false,
            ShowActivated = false, CanResize = false, Background = Brush.Parse("#181B21"), Content = row
        };
        w.Opened += (_, _) =>
        {
            var screen = w.Screens.Primary;
            if (screen == null) return;
            var area = screen.WorkingArea;
            w.Position = new PixelPoint(area.Right - (int)(356 * screen.Scaling), area.Bottom - (int)(98 * screen.Scaling));
        };
        current = w;
        w.Show();
        DispatcherTimer.RunOnce(() => w.Close(), TimeSpan.FromSeconds(4));
    }
}
