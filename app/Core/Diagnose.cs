using System;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace RoomCast.Core;

public enum ProbeResult { BadAddress, NoAnswer, NeedsPassword, WrongPassword, SnapcastDown, Ok }

/// <summary>Controlli per la guida "Non trovo il server?".</summary>
public static class Diagnose
{
    public static bool ValidHost(string host) => Regex.IsMatch(host ?? "", @"^[A-Za-z0-9.\-]{1,100}$");

    public static async Task<ProbeResult> Probe(string host, string password)
    {
        if (!ValidHost(host)) return ProbeResult.BadAddress;
        bool locked;
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(3) };
            var hello = JsonNode.Parse(await http.GetStringAsync($"http://{host}:8780/api/hello"));
            if (hello?["roomcast"] == null) return ProbeResult.NoAnswer;
            locked = hello["password"]?.GetValue<bool>() == true;
        }
        catch (Exception) { return ProbeResult.NoAnswer; }
        if (locked && string.IsNullOrEmpty(password)) return await Snapcast(host) ? ProbeResult.NeedsPassword : ProbeResult.SnapcastDown;
        if (locked)
        {
            try { await new RoomCastBackend(host, password).State(); }
            catch (AuthException) { return ProbeResult.WrongPassword; }
            catch (Exception) { return ProbeResult.NoAnswer; }
        }
        return await Snapcast(host) ? ProbeResult.Ok : ProbeResult.SnapcastDown;
    }

    static async Task<bool> Snapcast(string host)
    {
        try
        {
            using var tcp = new TcpClient();
            await tcp.ConnectAsync(host, 1705).WaitAsync(TimeSpan.FromSeconds(3));
            return true;
        }
        catch (Exception) { return false; }
    }

    /// <summary>"192.168.2" per 192.168.2.91; null se non è un indirizzo IPv4.</summary>
    public static string Subnet(string ip) =>
        IPAddress.TryParse(ip, out var a) && a.AddressFamily == AddressFamily.InterNetwork && ip.Count(c => c == '.') == 3
            ? ip[..ip.LastIndexOf('.')] : null;
}
