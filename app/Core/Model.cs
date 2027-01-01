using System;
using System.Collections.Generic;
using System.IO;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace RoomCast.Core;

public class Room
{
    public string Id { get; set; }
    public string Name { get; set; }
    public string Host { get; set; }
    public string Os { get; set; }
    public bool Connected { get; set; }
    public int Volume { get; set; }
    public bool Muted { get; set; }
    public int Latency { get; set; }
}
public class Track
{
    public string Title { get; set; }
    public string Artist { get; set; }
    public string Album { get; set; }
    public string Cover { get; set; }
    public double Position { get; set; }       // secondi; Duration = 0 se il server non lo sa
    public double Duration { get; set; }
}
public class Zone
{
    public string Name { get; set; }
    public List<string> Rooms { get; set; } = new();
}
public class Station
{
    public string Name { get; set; }
    public string Url { get; set; }
    public string Info { get; set; }
}
public class RadioState
{
    public string Unavailable { get; set; }
    public Station Playing { get; set; }
    public List<Station> Stations { get; set; } = new();
}
public class BluetoothState
{
    public string Unavailable { get; set; }
    public bool Enabled { get; set; }
    public string Device { get; set; }
    public int Pairing { get; set; }
}
public class CastState
{
    public bool Active { get; set; }
    public string App { get; set; }
}
public class ServerState
{
    public RadioState Radio { get; set; }          // null: server senza radio e Bluetooth (prima della 0.3.8)
    public BluetoothState Bluetooth { get; set; }
    public CastState Cast { get; set; }
    public bool SourcesReady { get; set; }
    public string Roomcast { get; set; }
    public string Host { get; set; }
    public string Snapcast { get; set; }
    public string AirplayName { get; set; }
    public int Buffer { get; set; } = 1000;
    public bool Running { get; set; }
    public bool Telemetry { get; set; }        // conteggio anonimo scelto sul server
    public bool TelemetryNotice { get; set; }  // true: l'avviso non è ancora stato mostrato
    public long Uptime { get; set; }
    public List<Room> Clients { get; set; } = new();
    public Track Track { get; set; }
    public List<Zone> Groups { get; set; } = new();
    [JsonPropertyName("betaEngine")]
    public bool BetaEngineOn { get; set; }
    public BetaInstallStatus BetaInstall { get; set; }
}
public class BetaInstallStatus
{
    public string State { get; set; }       // downloading, installing, uninstalling, done, error
    public string Message { get; set; }
}

public class Settings
{
    public string Server { get; set; } = "";
    public bool Managed { get; set; }          // true: server RoomCast (porta 8780); false: solo Snapcast (1705)
    public string Password { get; set; } = "";  // cifrata con DPAPI su Windows
    public string Device { get; set; } = "";
    public string DeviceName { get; set; } = "";
    public string Language { get; set; } = "";
    public bool Playing { get; set; } = true;
    public bool CloseToTray { get; set; } = true;
    public bool Notify { get; set; } = true;
    public bool Discord { get; set; }          // spenta finché non la scegli
    public bool DiscordButtons { get; set; } = true;
    public string Group { get; set; } = "";
    public List<Zone> LocalGroups { get; set; } = new();
    public string BetaTicket { get; set; } = "";  // vuoto: beta non sbloccata su questo PC
    public bool BetaTester { get; set; }  // resta true anche se il codice viene cancellato/revocato: serve solo per continuare a vedere gli aggiornamenti beta
    public bool BetaEngine { get; set; }           // true: usa il motore nuovo invece di snapclient
    public string BetaInstallId { get; set; } = "";  // generato una volta sola, identifica questa installazione all'addon beta

    public static string Folder => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "RoomCast");
    static string FilePath => Path.Combine(Folder, "settings.json");

    public static Settings Load()
    {
        Settings s;
        try { s = JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath)) ?? new Settings(); }
        catch { return new Settings(); }
        // chi aveva già un codice prima che BetaTester esistesse non deve perdere le beta al primo avvio nuovo
        if (s.BetaTicket != "") s.BetaTester = true;
        return s;
    }
    public void Save()
    {
        try { Directory.CreateDirectory(Folder); File.WriteAllText(FilePath, JsonSerializer.Serialize(this)); }
        catch { /* le impostazioni non salvate non devono chiudere l'app */ }
    }
}
