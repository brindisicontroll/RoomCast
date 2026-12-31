using System;
using System.IO;
using System.Net.Http;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace RoomCast.Core;

/// <summary>Beta chiusa del nuovo motore: riscatta il codice sul sito, conserva il biglietto nelle impostazioni.</summary>
public static class Beta
{
    const string Site = "https://roomcast.brindisicontroll.eu";

    public static async Task<string> Redeem(string code)
    {
        code = code.Trim().ToUpperInvariant();
        if (!Regex.IsMatch(code, "^[0-9A-F]{8}$")) throw new ArgumentException("Codice non valido: deve essere di 8 caratteri.");
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        var res = await http.PostAsJsonAsync(Site + "/api/beta/redeem", new { code });
        if (res.IsSuccessStatusCode)
        {
            var body = await res.Content.ReadFromJsonAsync<JsonElement>();
            return body.GetProperty("ticket").GetString();
        }
        var err = await res.Content.ReadFromJsonAsync<JsonElement>();
        throw new IOException(err.TryGetProperty("error", out var e) ? e.GetString() : "Codice non valido");
    }
}
