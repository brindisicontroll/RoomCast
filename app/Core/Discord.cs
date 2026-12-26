using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Pipes;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace RoomCast.Core;

/// <summary>"In ascolto di RoomCast" sul profilo Discord: si parla con l'app Discord di questo computer,
/// attraverso il suo canale locale. Se Discord è chiuso non succede niente e si riprova.</summary>
public sealed class DiscordPresence : IDisposable
{
    /// <summary>Application ID di RoomCast sul portale sviluppatori Discord (è pubblico). Vuoto: funzione nascosta.</summary>
    const string BuiltInId = "1586386169942384652";
    public static string ClientId => Environment.GetEnvironmentVariable("ROOMCAST_DISCORD_ID") ?? BuiltInId;

    public const string Site = "https://roomcast.brindisicontroll.eu";
    public const string Source = "https://github.com/brindisicontroll/RoomCast";

    readonly SemaphoreSlim gate = new(1, 1);
    Stream pipe;
    string sent;                 // ultima attività inviata, per non ripeterla
    string song;
    long since;

    /// <summary>track = null (niente in riproduzione o funzione spenta) toglie la presenza.</summary>
    public async Task Update(Track track, bool buttons)
    {
        if (ClientId.Length == 0 || !await gate.WaitAsync(0)) return;
        try
        {
            if (track?.Title == null) { Close(); return; }
            var key = track.Title + "|" + track.Artist;
            var start = DateTimeOffset.UtcNow.ToUnixTimeSeconds() - (long)Math.Round(track.Position);
            // si reinvia solo per un brano nuovo o un salto, non per le piccole oscillazioni
            if (key != song || (track.Duration > 0 && Math.Abs(start - since) > 2)) { song = key; since = start; }
            var activity = Activity(track, buttons, since);
            var json = JsonSerializer.Serialize(activity);
            if (pipe != null && json == sent) return;
            using var timeout = new CancellationTokenSource(3000);
            if (pipe == null)
            {
                pipe = await Open(timeout.Token);
                if (pipe == null) return;
                await Send(0, new { v = 1, client_id = ClientId }, timeout.Token);
            }
            await Send(1, new { cmd = "SET_ACTIVITY", args = new { pid = Environment.ProcessId, activity }, nonce = Guid.NewGuid().ToString() }, timeout.Token);
            sent = json;
        }
        catch (Exception) { Close(); }
        finally { gate.Release(); }
    }

    public static Dictionary<string, object> Activity(Track track, bool buttons, long start)
    {
        // Discord rifiuta testi sotto 2 o sopra 128 caratteri
        static string Fit(string s) => string.IsNullOrWhiteSpace(s) ? null : s.Length > 128 ? s[..127] + "…" : s.PadRight(2);
        var a = new Dictionary<string, object>
        {
            ["type"] = 2,        // "In ascolto di"
            ["details"] = Fit(track.Title),
            // con inizio e fine Discord disegna la barra di avanzamento
            ["timestamps"] = track.Duration > 0 ? (object)new { start, end = start + (long)Math.Round(track.Duration) } : new { start },
            ["assets"] = new { large_image = Site + "/logo.png" },
        };
        if (Fit(track.Artist) is { } artist) a["state"] = artist;
        if (buttons) a["buttons"] = new[] { new { label = "RoomCast", url = Site }, new { label = "GitHub", url = Source } };
        return a;
    }

    static async Task<Stream> Open(CancellationToken stop)
    {
        for (var i = 0; i < 10; i++)
        {
            try
            {
                if (OperatingSystem.IsWindows())
                {
                    var p = new NamedPipeClientStream(".", "discord-ipc-" + i, PipeDirection.InOut, PipeOptions.Asynchronous);
                    try { await p.ConnectAsync(100, stop); return p; }
                    catch { p.Dispose(); throw; }
                }
                var dir = Environment.GetEnvironmentVariable("XDG_RUNTIME_DIR") ?? Path.GetTempPath();
                var path = Path.Combine(dir, "discord-ipc-" + i);
                if (!File.Exists(path)) continue;
                var s = new Socket(AddressFamily.Unix, SocketType.Stream, ProtocolType.Unspecified);
                try { await s.ConnectAsync(new UnixDomainSocketEndPoint(path), stop); return new NetworkStream(s, true); }
                catch { s.Dispose(); throw; }
            }
            catch (Exception) when (!stop.IsCancellationRequested) { /* canale assente: si prova il successivo */ }
        }
        return null;
    }

    /// <summary>Messaggio: codice e lunghezza (4 byte ciascuno) più JSON. Discord risponde a ognuno.</summary>
    async Task Send(int op, object body, CancellationToken stop)
    {
        var json = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(body));
        var frame = new byte[8 + json.Length];
        BitConverter.TryWriteBytes(frame.AsSpan(0), op);
        BitConverter.TryWriteBytes(frame.AsSpan(4), json.Length);
        json.CopyTo(frame, 8);
        await pipe.WriteAsync(frame, stop);
        var head = new byte[8];
        await pipe.ReadExactlyAsync(head, stop);
        var length = BitConverter.ToInt32(head, 4);
        if (BitConverter.ToInt32(head, 0) == 2 || length is < 0 or > 65536) throw new IOException("Discord");
        await pipe.ReadExactlyAsync(new byte[length], stop);
    }

    void Close() { pipe?.Dispose(); pipe = null; sent = null; }

    public void Dispose() => Close();      // chiudere il canale toglie la presenza
}
