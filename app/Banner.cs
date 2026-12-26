using System;
using System.IO;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Headless;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Threading;

namespace RoomCast;

/// <summary>Immagine di testa del README, composta dalle schermate appena disegnate.</summary>
static class Banner
{
    public static void Render(string dir, string lang)
    {
        var it = lang == "it";
        var canvas = new Canvas { Width = 1280, Height = 640, ClipToBounds = true };
        void Put(Control c, double x, double y) { Canvas.SetLeft(c, x); Canvas.SetTop(c, y); canvas.Children.Add(c); }
        Border Shot(string page, double width, double angle) => new()
        {
            Width = width, Height = width * 2 / 3, CornerRadius = new CornerRadius(12), ClipToBounds = true,
            BorderBrush = Brush.Parse("#2C313B"), BorderThickness = new Thickness(1),
            BoxShadow = BoxShadows.Parse("0 24 60 0 #B0000000"), RenderTransform = new RotateTransform(angle),
            Child = new Image { Source = new Bitmap(Path.Combine(dir, $"{page}-{lang}.png")), Stretch = Stretch.Uniform }
        };
        Put(Shot("server", 560, -4), 800, 40);
        Put(Shot("home", 700, -4), 640, 190);

        var logo = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, Height = 60 };
        foreach (var h in new[] { 34.0, 60.0, 26.0 })
            logo.Children.Add(new Border { Width = 12, Height = h, CornerRadius = new CornerRadius(6), Background = Brush.Parse("#E0AC4C"), VerticalAlignment = VerticalAlignment.Center });
        Put(logo, 72, 130);
        Put(new TextBlock { Text = "RoomCast", FontSize = 76, FontWeight = FontWeight.Bold, LetterSpacing = -2.5 }, 66, 200);
        Put(new TextBlock { Text = it ? "La stessa musica,\nin ogni stanza." : "The same music,\nin every room.", FontSize = 34, FontWeight = FontWeight.SemiBold, Foreground = Brush.Parse("#E0AC4C"), LineHeight = 42 }, 70, 312);
        Put(new TextBlock { Text = it ? "Multiroom libero con AirPlay, sincronizzato.\nWindows · Linux · Raspberry Pi · Android" : "Free, synchronized multiroom with AirPlay.\nWindows · Linux · Raspberry Pi · Android", FontSize = 19, Foreground = Brush.Parse("#98A1B0"), LineHeight = 30 }, 70, 430);

        var w = new Window { Width = 1280, Height = 640, Background = Brush.Parse("#0F1115"), Content = canvas };
        w.Show();
        Dispatcher.UIThread.RunJobs();
        w.CaptureRenderedFrame().Save(Path.Combine(dir, $"banner-{lang}.png"));
        w.Close();
    }
}
