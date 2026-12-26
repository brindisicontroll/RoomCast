using System;
using System.Diagnostics;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Media;
using Avalonia.Threading;

namespace RoomCast;

/// <summary>Animazione della ricerca: onde che si allargano e particelle in orbita attorno al centro.</summary>
public class Radar : Control
{
    const int Count = 90, Waves = 3;
    const double Inner = 36, Outer = 140;
    static readonly Color Accent = Color.Parse("#E0AC4C");

    readonly (double angle, double phase, double speed, double size, double spin)[] dots = new (double, double, double, double, double)[Count];
    readonly DispatcherTimer timer = new() { Interval = TimeSpan.FromMilliseconds(16) };
    readonly Stopwatch clock = new();
    double time = 3.2, energy = 1, last;

    /// <summary>Vero mentre cerca: finita la ricerca il movimento si calma.</summary>
    public bool Searching { get; set; } = true;

    public bool Active
    {
        set
        {
            if (value == timer.IsEnabled) return;
            if (value) { clock.Restart(); last = 0; timer.Start(); }
            else timer.Stop();
        }
    }

    public Radar()
    {
        IsHitTestVisible = false;
        var random = new Random(7);
        for (var i = 0; i < Count; i++)
            dots[i] = (random.NextDouble() * Math.Tau, random.NextDouble(), 0.10 + random.NextDouble() * 0.16,
                       1.1 + random.NextDouble() * 1.9, (random.NextDouble() - 0.35) * 0.55);
        timer.Tick += (_, _) =>
        {
            var now = clock.Elapsed.TotalSeconds;
            var step = Math.Min(now - last, 0.1);
            last = now;
            if (!IsEffectivelyVisible) return;
            energy += ((Searching ? 1 : 0.3) - energy) * Math.Min(1, step * 2);
            time += step * energy;
            InvalidateVisual();
        };
    }

    static IBrush Fade(double alpha) => new SolidColorBrush(Accent, Math.Clamp(alpha, 0, 1));

    public override void Render(DrawingContext context)
    {
        var center = new Point(Bounds.Width / 2, Bounds.Height / 2);

        for (var i = 0; i < Waves; i++)
        {
            var p = (time * 0.42 + (double)i / Waves) % 1;
            var r = Inner + p * 104;
            context.DrawEllipse(null, new Pen(Fade((1 - p) * (1 - p) * 0.75 * Math.Min(1, p * 8)), 2), center, r, r);
        }

        foreach (var (angle, phase, speed, size, spin) in dots)
        {
            var p = (time * speed + phase) % 1;
            var alpha = Math.Sin(p * Math.PI) * (1 - p * 0.45);
            // tre punti: la particella e una breve scia dietro di lei
            for (var tail = 2; tail >= 0; tail--)
            {
                var q = Math.Max(0, p - tail * 0.025);
                var a = angle + time * spin - tail * spin * 0.09;
                var r = Inner + q * (Outer - Inner);
                var at = new Point(center.X + Math.Cos(a) * r, center.Y + Math.Sin(a) * r);
                var s = size * (1 - tail * 0.25);
                context.DrawEllipse(Fade(alpha * (1 - tail * 0.38)), null, at, s, s);
            }
        }

        var pulse = 33 + Math.Sin(time * 3.4) * 1.8 * energy;
        context.DrawEllipse(Fade(0.14), null, center, pulse + 11, pulse + 11);
        context.DrawEllipse(Fade(1), null, center, pulse, pulse);
    }
}
