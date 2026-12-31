using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Tasks;

namespace RoomCast.Core;

public interface IBackend
{
    bool Managed { get; }
    Task<ServerState> State();
    Task Act(string action, string id = null, object value = null);
    Task<byte[]> Cover();
}

public class AuthException : Exception { }

/// <summary>Server RoomCast (HTTP).</summary>
public class RoomCastBackend : IBackend
{
    static readonly JsonSerializerOptions Json = new() { PropertyNameCaseInsensitive = true };
    readonly HttpClient http;
    public bool Managed => true;

    public RoomCastBackend(string server, string password)
    {
        http = new HttpClient { BaseAddress = new Uri("http://" + (server.Contains(':') ? server : server + ":8780")), Timeout = TimeSpan.FromSeconds(8) };
        if (!string.IsNullOrEmpty(password))
            http.DefaultRequestHeaders.Add("X-RoomCast-Password", Convert.ToBase64String(Encoding.UTF8.GetBytes(password)));
    }

    public async Task<ServerState> State()
    {
        using var r = await http.GetAsync("/api/state");
        if (r.StatusCode == HttpStatusCode.Unauthorized) throw new AuthException();
        r.EnsureSuccessStatusCode();
        return JsonSerializer.Deserialize<ServerState>(await r.Content.ReadAsStringAsync(), Json);
    }

    public async Task Act(string action, string id = null, object value = null)
    {
        var body = new StringContent(JsonSerializer.Serialize(new { action, id, value }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }), Encoding.UTF8);
        body.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");
        using var r = await http.PostAsync("/api/action", body);
        if (r.StatusCode == HttpStatusCode.Unauthorized) throw new AuthException();
        if (!r.IsSuccessStatusCode)
            throw new IOException(JsonNode.Parse(await r.Content.ReadAsStringAsync())?["error"]?.ToString() ?? r.ReasonPhrase);
    }

    public async Task<List<Station>> SearchRadio(string query)
    {
        using var r = await http.GetAsync("/api/radio/search?q=" + Uri.EscapeDataString(query));
        var text = await r.Content.ReadAsStringAsync();
        if (!r.IsSuccessStatusCode) throw new IOException(JsonNode.Parse(text)?["error"]?.ToString() ?? r.ReasonPhrase);
        return JsonNode.Parse(text)["stations"].Deserialize<List<Station>>(Json);
    }

    public async Task Play(Station s)
    {
        var body = new StringContent(JsonSerializer.Serialize(new { action = "radioPlay", value = s.Url, name = s.Name }), Encoding.UTF8);
        body.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");
        using var r = await http.PostAsync("/api/action", body);
        if (!r.IsSuccessStatusCode)
            throw new IOException(JsonNode.Parse(await r.Content.ReadAsStringAsync())?["error"]?.ToString() ?? r.ReasonPhrase);
    }

    /// <summary>Aggiornamento disponibile per il server (versione, livello) oppure null.</summary>
    public async Task<(string version, string level)?> ServerUpdate()
    {
        using var r = await http.GetAsync("/api/update");
        if (!r.IsSuccessStatusCode) return null;
        var u = JsonNode.Parse(await r.Content.ReadAsStringAsync())?["update"];
        return u == null ? null : (u["version"].ToString(), u["level"].ToString());
    }

    public async Task<byte[]> Cover()
    {
        using var r = await http.GetAsync("/api/cover");
        return r.IsSuccessStatusCode ? await r.Content.ReadAsByteArrayAsync() : null;
    }
}

/// <summary>Snapcast senza server RoomCast: stanze e volumi via JSON-RPC, gruppi salvati in locale.</summary>
public class SnapcastBackend : IBackend
{
    readonly string host;
    readonly Settings settings;
    byte[] cover;
    public bool Managed => false;

    public SnapcastBackend(string server, Settings s) { host = server.Split(':')[0]; settings = s; }

    async Task<JsonNode> Call(string method, object args = null)
    {
        using var timeout = new CancellationTokenSource(6000);
        using var c = new TcpClient();
        await c.ConnectAsync(host, 1705, timeout.Token);
        var stream = c.GetStream();
        var req = new Dictionary<string, object> { ["id"] = 1, ["jsonrpc"] = "2.0", ["method"] = method };
        if (args != null) req["params"] = args;
        var bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(req) + "\r\n");
        await stream.WriteAsync(bytes, timeout.Token);
        using var reader = new StreamReader(stream, new UTF8Encoding(false));
        while (await reader.ReadLineAsync(timeout.Token) is { } line)
        {
            if (!line.StartsWith('{')) continue;
            var d = JsonNode.Parse(line);
            if (d?["id"]?.ToString() != "1") continue;
            if (d["error"] != null) throw new IOException(d["error"]["message"]?.ToString());
            return d["result"];
        }
        throw new IOException("Snapcast");
    }

    public async Task<ServerState> State()
    {
        var srv = (await Call("Server.GetStatus"))["server"];
        var s = new ServerState { Host = host, Running = true, Snapcast = srv["server"]?["snapserver"]?["version"]?.ToString(), Groups = settings.LocalGroups };
        foreach (var g in srv["groups"].AsArray())
            foreach (var c in g["clients"].AsArray())
            {
                var cfg = c["config"];
                var name = cfg["name"]?.ToString();
                s.Clients.Add(new Room
                {
                    Id = c["id"].ToString(), Host = c["host"]?["name"]?.ToString(), Os = c["host"]?["os"]?.ToString() is "Windows 8" ? "Windows" : c["host"]?["os"]?.ToString(),
                    Name = string.IsNullOrEmpty(name) ? c["host"]?["name"]?.ToString() : name,
                    Connected = (bool)c["connected"], Volume = (int)cfg["volume"]["percent"],
                    Muted = (bool)cfg["volume"]["muted"], Latency = (int)(cfg["latency"] ?? 0)
                });
            }
        s.Clients = s.Clients.OrderByDescending(r => r.Connected).ThenBy(r => r.Name, StringComparer.OrdinalIgnoreCase).ToList();
        cover = null;
        foreach (var st in srv["streams"].AsArray())
        {
            if (st["status"]?.ToString() != "playing") continue;
            var m = st["properties"]?["metadata"];
            var art = m?["artData"]?["data"]?.ToString();
            if (art != null) cover = Convert.FromBase64String(art);
            var artist = m?["artist"] is JsonArray a ? string.Join(", ", a.Select(x => x.ToString())) : m?["artist"]?.ToString();
            s.Track = new Track { Title = m?["title"]?.ToString(), Album = m?["album"]?.ToString(), Artist = artist, Cover = art == null ? null : art.Length + "-" + m["title"] };
            break;
        }
        return s;
    }

    public async Task Act(string action, string id = null, object value = null)
    {
        if (action == "groups") { settings.LocalGroups = (List<Zone>)value; settings.Save(); return; }
        if (action is "volume" or "mute")
        {
            var cur = (await State()).Clients.First(r => r.Id == id);
            await Call("Client.SetVolume", new { id, volume = new { percent = action == "volume" ? (int)value : cur.Volume, muted = action == "mute" ? (bool)value : cur.Muted } });
        }
        else if (action == "latency") await Call("Client.SetLatency", new { id, latency = (int)value });
        else if (action == "rename") await Call("Client.SetName", new { id, name = (string)value });
        else throw new NotSupportedException();
    }

    public Task<byte[]> Cover() => Task.FromResult(cover);
}

/// <summary>Dati finti, per le schermate del README.</summary>
public class DemoBackend : IBackend
{
    public bool Managed => true;
    static string L(string it, string en) => App.T("Day") == "Zona giorno" ? it : en;
    public Task Act(string action, string id = null, object value = null) => Task.CompletedTask;
    public Task<byte[]> Cover() => Task.FromResult<byte[]>(null);
    public Task<ServerState> State() => Task.FromResult(new ServerState
    {
        Radio = new RadioState { Stations = new() { new Station { Name = "Radio Deejay", Url = "tunein:s114685" }, new Station { Name = "Rai Radio 2", Url = "tunein:s25596" } } },
        Bluetooth = new BluetoothState(),
        Roomcast = "0.1.0", Host = "raspberrypi", Snapcast = "0.35.0", AirplayName = "RoomCast", Buffer = 500, Running = true, Uptime = 273600,
        Track = new Track { Title = L("Sere d'agosto", "August Evenings"), Artist = "Luna Parco", Album = L("Lungomare", "Seafront"), Position = 74, Duration = 214 },
        Groups = new() { new Zone { Name = App.T("Day"), Rooms = new() { "a", "b" } }, new Zone { Name = App.T("Night"), Rooms = new() { "d" } } },
        Clients = new()
        {
            new Room { Id = "a", Name = L("Salotto", "Living room"), Os = "Raspberry Pi", Connected = true, Volume = 55 },
            new Room { Id = "b", Name = L("Cucina", "Kitchen"), Os = "Raspberry Pi Zero", Connected = true, Volume = 38, Latency = 20 },
            new Room { Id = "c", Name = L("Studio", "Office"), Host = Environment.MachineName, Os = "Windows 11", Connected = true, Volume = 62 },
            new Room { Id = "d", Name = L("Camera", "Bedroom"), Os = "Android 15", Connected = true, Volume = 30, Latency = -15 },
        }
    });
}

public record Found(string Address, string Name, bool Managed, bool Password);

/// <summary>Cerca il server sulle sottoreti locali: prima RoomCast (8780), poi Snapcast (1705).</summary>
public static class Discovery
{
    static IEnumerable<IPAddress> Local() => NetworkInterface.GetAllNetworkInterfaces()
        .Where(n => n.OperationalStatus == OperationalStatus.Up && n.NetworkInterfaceType != NetworkInterfaceType.Loopback)
        .SelectMany(n => n.GetIPProperties().UnicastAddresses)
        .Select(a => a.Address).Where(a => a.AddressFamily == AddressFamily.InterNetwork && IsPrivate(a.GetAddressBytes()));

    // solo gli indirizzi di casa: 10/8, 172.16/12, 192.168/16
    public static bool IsPrivate(byte[] b) => b[0] == 10 || (b[0] == 172 && b[1] is >= 16 and <= 31) || (b[0] == 192 && b[1] == 168);

    public static string MyAddresses() => string.Join(", ", Local().Select(a => a.ToString()).Distinct().Take(4));

    public static async Task<List<Found>> Scan(Action<Found> found)
    {
        var bases = Local().Select(a => a.GetAddressBytes())
            .Select(b => $"{b[0]}.{b[1]}.{b[2]}.").Distinct().Take(4).ToList();
        var results = new List<Found>();
        using var gate = new SemaphoreSlim(128);
        var http = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
        var tasks = bases.SelectMany(b => Enumerable.Range(1, 254).Select(i => b + i)).Select(async ip =>
        {
            await gate.WaitAsync();
            try
            {
                Found f = null;
                // le due porte insieme: un indirizzo vuoto costa un solo tempo di attesa
                var web = Open(ip, 8780);
                var control = Open(ip, 1705);
                if (await web)
                {
                    try
                    {
                        var hello = JsonNode.Parse(await http.GetStringAsync($"http://{ip}:8780/api/hello"));
                        if (hello?["roomcast"] != null) f = new Found(ip, hello["host"]?.ToString() ?? ip, true, (bool)hello["password"]);
                    }
                    catch { }
                }
                if (await control && f == null) f = new Found(ip, ip, false, false);
                if (f != null) { lock (results) results.Add(f); found(f); }
            }
            finally { gate.Release(); }
        }).ToList();
        await Task.WhenAll(tasks);
        return results;
    }

    static async Task<bool> Open(string ip, int port)
    {
        using var t = new CancellationTokenSource(600);
        using var c = new TcpClient();
        try { await c.ConnectAsync(ip, port, t.Token); return true; }
        catch { return false; }
    }
}
