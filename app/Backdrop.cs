using System;
using System.Diagnostics;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Media;
using Avalonia.Threading;

namespace RoomCast;

/// <summary>Lo sfondo vivo: macchie di colore della copertina che si muovono piano. A ogni copertina cambiano colori e traiettorie.</summary>
public class Backdrop : Control
{
    const int Count = 6;
    struct Blob { public double R, G, B, X, Y, Ax, Ay, Size, Speed; }

    readonly Blob[] now = new Blob[Count], next = new Blob[Count];
    readonly double[] angle = new double[Count];
    readonly Random random = new();
    readonly DispatcherTimer timer;
    readonly Stopwatch clock = Stopwatch.StartNew();
    double last;
    bool started;

    public Backdrop()
    {
        timer = new DispatcherTimer(TimeSpan.FromMilliseconds(33), DispatcherPriority.Background, (_, _) => Tick());
        for (var i = 0; i < Count; i++) angle[i] = random.NextDouble() * Math.PI * 2;
    }

    public void Show(Color[] colors)
    {
        double Between(double a, double b) => a + random.NextDouble() * (b - a);
        for (var i = 0; i < Count; i++)
        {
            var c = colors[i % colors.Length];
            var light = i < colors.Length ? 1.0 : Between(0.65, 1.3);   // i doppioni sono più chiari o più scuri
            next[i] = new Blob
            {
                R = Math.Min(255, c.R * light), G = Math.Min(255, c.G * light), B = Math.Min(255, c.B * light),
                // una per zona, così non si ammucchiano tutte dalla stessa parte
                X = (i % 3) / 3.0 + Between(0.05, 0.28), Y = (i / 3) * 0.5 + Between(0.08, 0.42),
                Ax = Between(0.12, 0.3), Ay = Between(0.12, 0.3), Size = Between(0.42, 0.7),
                Speed = Between(0.18, 0.45) * (random.Next(2) == 0 ? -1 : 1),
            };
        }
        if (!started) { Array.Copy(next, now, Count); started = true; }
        InvalidateVisual();
    }

    /// <summary>Fa passare del tempo: le macchie si spostano e scivolano verso i nuovi colori.</summary>
    public void Advance(double seconds)
    {
        var k = 1 - Math.Exp(-seconds * 1.8);
        double To(double a, double b) => a + (b - a) * k;
        for (var i = 0; i < Count; i++)
        {
            ref var b = ref now[i];
            var t = next[i];
            b.R = To(b.R, t.R); b.G = To(b.G, t.G); b.B = To(b.B, t.B);
            b.X = To(b.X, t.X); b.Y = To(b.Y, t.Y); b.Ax = To(b.Ax, t.Ax); b.Ay = To(b.Ay, t.Ay);
            b.Size = To(b.Size, t.Size); b.Speed = To(b.Speed, t.Speed);
            angle[i] += b.Speed * seconds;
        }
        InvalidateVisual();
    }

    void Tick()
    {
        var at = clock.Elapsed.TotalSeconds;
        var passed = Math.Min(0.1, at - last);
        last = at;
        // finestra chiusa nella tray o ridotta a icona: niente disegni, niente consumo
        if (TopLevel.GetTopLevel(this) is Window { IsVisible: true } w && w.WindowState != WindowState.Minimized) Advance(passed);
    }

    protected override void OnAttachedToVisualTree(VisualTreeAttachmentEventArgs e) { base.OnAttachedToVisualTree(e); timer.Start(); }
    protected override void OnDetachedFromVisualTree(VisualTreeAttachmentEventArgs e) { timer.Stop(); base.OnDetachedFromVisualTree(e); }

    public override void Render(DrawingContext context)
    {
        if (!started) return;
        var area = new Rect(Bounds.Size);
        static byte B(double v) => (byte)Math.Clamp(v, 0, 255);
        double r = 0, g = 0, bl = 0;
        foreach (var b in now) { r += b.R; g += b.G; bl += b.B; }
        context.FillRectangle(new SolidColorBrush(Color.FromRgb(B(r / Count * 0.55), B(g / Count * 0.55), B(bl / Count * 0.55))), area);
        for (var i = 0; i < Count; i++)
        {
            var b = now[i];
            var at = new RelativePoint(b.X + b.Ax * Math.Sin(angle[i]), b.Y + b.Ay * Math.Cos(angle[i] * 0.73 + i), RelativeUnit.Relative);
            var size = b.Size * (1 + 0.15 * Math.Sin(angle[i] * 1.31 + i * 2));
            var color = Color.FromRgb(B(b.R), B(b.G), B(b.B));
            context.FillRectangle(new RadialGradientBrush
            {
                Center = at, GradientOrigin = at,
                RadiusX = new RelativeScalar(size, RelativeUnit.Relative), RadiusY = new RelativeScalar(size * 1.2, RelativeUnit.Relative),
                GradientStops =
                {
                    new GradientStop(Color.FromArgb(235, color.R, color.G, color.B), 0),
                    new GradientStop(Color.FromArgb(130, color.R, color.G, color.B), 0.5),
                    new GradientStop(Color.FromArgb(0, color.R, color.G, color.B), 1),
                },
            }, area);
        }
    }
}
