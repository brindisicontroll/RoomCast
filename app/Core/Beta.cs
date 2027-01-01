using System;
using System.IO;
using System.Net.Http;
using System.Net.Http.Json;
using System.Reflection;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace RoomCast.Core;

/// <summary>Beta chiusa del nuovo motore: riscatta il codice direttamente con l'addon Discord, che tiene
/// il ruolo beta come unica fonte di verità. Il sito non c'entra più in questo scambio.</summary>
public static class Beta
{
    const string Api = "https://roomcast.brindisicontroll.eu/api/v1";

    public static async Task<string> Redeem(string code, Settings settings)
    {
        code = Regex.Replace(code.Trim().ToUpperInvariant(), @"\s+", "");
        if (!Regex.IsMatch(code, "^RC-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$")) throw new ArgumentException("Codice non valido: deve essere nella forma RC-XXXX-XXXX-XXXX.");
        if (settings.BetaInstallId == "") { settings.BetaInstallId = Guid.NewGuid().ToString(); settings.Save(); }
        var version = Assembly.GetExecutingAssembly().GetName().Version?.ToString(3) ?? "0.0.0";
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        var res = await http.PostAsJsonAsync(Api + "/beta/redeem", new { code, installId = settings.BetaInstallId, appVersion = version });
        var body = await res.Content.ReadFromJsonAsync<JsonElement>();
        if (res.IsSuccessStatusCode && body.TryGetProperty("ok", out var ok) && ok.GetBoolean())
            return body.GetProperty("data").GetProperty("token").GetString();
        throw new IOException(body.TryGetProperty("error", out var e) && e.TryGetProperty("message", out var m) ? m.GetString() : "Codice non valido");
    }
}
