using System.Collections.Generic;
using System.Globalization;
using Avalonia;
using Avalonia.Controls.ApplicationLifetimes;
using Avalonia.Markup.Xaml.Styling;
using Avalonia.Styling;
using Avalonia.Themes.Fluent;
using System;

namespace RoomCast;

public class App : Application
{
    public override void Initialize()
    {
        RequestedThemeVariant = ThemeVariant.Dark;
        Styles.Add(new FluentTheme());
        Styles.Add(new StyleInclude(new Uri("avares://RoomCast/")) { Source = new Uri("avares://RoomCast/Theme.axaml") });
        SetLanguage(CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "it" ? "it" : "en");
    }

    public static string Lang = "en";
    public static string T(string key) => Lang == "it" ? Strings.All[key].it : Strings.All[key].en;

    public static void SetLanguage(string lang)
    {
        Lang = lang;
        foreach (var (key, v) in Strings.All) Current.Resources["S." + key] = lang == "it" ? v.it : v.en;
    }

    public override void OnFrameworkInitializationCompleted()
    {
        if (ApplicationLifetime is IClassicDesktopStyleApplicationLifetime d) Program.Launch(this, d);
        base.OnFrameworkInitializationCompleted();
    }
}

static class Strings
{
    public static readonly Dictionary<string, (string it, string en)> All = new()
    {
        ["Friend"] = ("Player musicale, beta", "Music player, beta"), ["Community"] = ("Community su Discord", "Discord community"), ["About"] = ("Informazioni", "About"), ["ProjectBy"] = ("Un progetto di brindisicontroll × EasySolutions · GPL-3.0", "A project by brindisicontroll × EasySolutions · GPL-3.0"), ["Home"] = ("Stanze", "Rooms"), ["Server"] = ("Server", "Server"), ["Settings"] = ("Impostazioni", "Settings"),
        ["Sources"] = ("Radio", "Radio"), ["SourcesTitle"] = ("Radio e Bluetooth", "Radio and Bluetooth"), ["SourcesSub"] = ("Suonano dal server, in tutte le stanze. AirPlay ha sempre la precedenza.", "They play from the server, in every room. AirPlay always comes first."),
        ["Search"] = ("Cerca", "Search"), ["SearchRadio"] = ("Cerca una radio su TuneIn", "Search a station on TuneIn"), ["Save"] = ("Salva", "Save"), ["Remove"] = ("Togli dalle salvate", "Remove from saved"), ["Stop"] = ("Ferma", "Stop"), ["Off"] = ("Spento", "Off"),
        ["RadioIdle"] = ("Nessuna radio in ascolto", "No station playing"), ["NoStation"] = ("Nessuna radio trovata", "No station found"), ["FirstUse"] = ("Preparo il server: la musica si ferma per qualche secondo", "Setting up the server: music stops for a few seconds"),
        ["Pair"] = ("Abbina un telefono", "Pair a phone"), ["Pairing"] = ("Cerca il server tra i dispositivi Bluetooth del telefono", "Pick the server in your phone’s Bluetooth list"), ["BtWait"] = ("In attesa di un telefono", "Waiting for a phone"),
        ["FromRadio"] = ("In riproduzione dalla radio", "Playing from radio"), ["FromBt"] = ("In riproduzione via Bluetooth", "Playing over Bluetooth"), ["FromApp"] = ("Trasmesso da un’app", "Cast from an app"), ["FromNamed"] = ("In riproduzione da {0}", "Playing from {0}"), ["NotConnected"] = ("Non collegate", "Offline"),
        ["NowPlaying"] = ("In riproduzione da iPhone via AirPlay", "Playing from iPhone over AirPlay"),
        ["AllHome"] = ("Tutta la casa", "Whole home"), ["Day"] = ("Zona giorno", "Living area"), ["Night"] = ("Zona notte", "Bedrooms"),
        ["NewGroup"] = ("Nuovo gruppo", "New group"), ["Rooms"] = ("Stanze", "Rooms"), ["Master"] = ("Volume del gruppo", "Group volume"),
        ["TurnOn"] = ("Accendi", "Turn on"), ["Stopped"] = ("Spento", "Stopped"), ["Offline"] = ("Non collegata", "Offline"), ["Muted"] = ("Muto", "Muted"),
        ["Idle"] = ("Niente in riproduzione", "Nothing playing"), ["IdleSub"] = ("Da iPhone o Mac scegli «{0}» in AirPlay", "Pick “{0}” in AirPlay on your iPhone or Mac"), ["Playing"] = ("In riproduzione via AirPlay", "Playing over AirPlay"),
        ["Unreachable"] = ("Server non raggiungibile", "Server unreachable"), ["StartAudio"] = ("Avvia audio", "Start audio"), ["DefaultOut"] = ("Predefinita di sistema", "System default"),
        ["Waiting"] = ("In attesa di collegamento…", "Waiting to connect…"), ["AudioOff"] = ("Audio fermo", "Audio stopped"), ["AudioError"] = ("Audio interrotto, riprovo…", "Audio stopped, retrying…"),
        ["Unmanaged"] = ("Questo è un server Snapcast senza RoomCast: stanze e volumi funzionano, ma accensione, buffer e nome AirPlay richiedono RoomCast sul server.", "This is a plain Snapcast server: rooms and volume work, but power, buffer and AirPlay name need RoomCast on the server."),
        ["ConfirmTitle"] = ("Confermi?", "Are you sure?"), ["ConfirmText"] = ("La musica si interrompe per qualche secondo.", "Music stops for a few seconds."),
        ["Rename"] = ("Nome della stanza", "Room name"), ["GroupName"] = ("Nome del gruppo", "Group name"), ["GroupRooms"] = ("Scegli le stanze. Doppio clic su un gruppo per modificarlo.", "Pick the rooms. Double-click a group to edit it."),
        ["Save"] = ("Salva", "Save"), ["Cancel"] = ("Annulla", "Cancel"), ["Delete"] = ("Elimina", "Delete"),
        ["Password"] = ("Password del server", "Server password"), ["WrongPassword"] = ("Password errata", "Wrong password"), ["ChangeServer"] = ("Cambia server", "Change server"),
        ["NotFound"] = ("Non trovo il server. Controlla che sia acceso e che questo dispositivo sia sulla stessa rete Wi-Fi o via cavo e sulla stessa subnet, senza rete ospiti o VPN.", "I can't find the server. Check it is on and that this device is on the same Wi-Fi or cable network and the same subnet, with no guest network or VPN."), ["Trouble"] = ("Non trovo il server?", "Server not found?"), ["Connection"] = ("Problemi di connessione", "Connection problems"), ["MyAddress"] = ("Indirizzo di questo dispositivo: {0}", "This device's address: {0}"),
        ["NoRepo"] = ("Disponibili dopo la pubblicazione su GitHub · versione {0}", "Available once published on GitHub · version {0}"), ["Current"] = ("Versione {0}: sei aggiornato", "Version {0}: you're up to date"), ["NewVersion"] = ("Disponibile la versione {0}", "Version {0} is available"), ["InstallUpdate"] = ("Installa", "Install"),
        ["TrayOpen"] = ("Apri RoomCast", "Open RoomCast"), ["TrayQuit"] = ("Esci", "Quit"),
        ["DayShort"] = ("g", "d"),
        ["Upgrade"] = ("Collega RoomCast", "Connect RoomCast"), ["NoRoomCast"] = ("RoomCast non risponde su questo server: è installato?", "RoomCast is not answering on this server: is it installed?"),
        ["ServerName"] = ("Nome del server", "Server name"), ["PasswordSaved"] = ("Viene salvata cifrata su questo PC: non te la chiederà più.", "Stored encrypted on this PC: you won't be asked again."),
        ["Open"] = ("Apri", "Open"), ["Later"] = ("Più tardi", "Later"), ["Details"] = ("Dettagli", "Details"), ["Downloading"] = ("Scarico l'aggiornamento…", "Downloading the update…"),
        ["Required"] = ("Devi aggiornare alla versione {0}", "You need to update to version {0}"), ["ServerNewVersion"] = ("Disponibile la versione {0} per il server", "Version {0} is available for the server"), ["UpdateServer"] = ("Aggiorna server", "Update server"),
        ["LevelBreaking"] = ("Obbligatorio", "Required"), ["LevelHotfix"] = ("Hotfix", "Hotfix"), ["LevelFix"] = ("Bug fix", "Bug fix"), ["LevelFeature"] = ("Novità", "New features"),
        ["DemoNotes"] = ("Corretto un problema che poteva interrompere l'audio dopo lo standby.", "Fixed an issue that could stop audio after sleep."),
        ["ThisPc"] = ("Questo PC", "This PC"), ["Output"] = ("Uscita audio", "Audio output"), ["Stop"] = ("Ferma audio", "Stop audio"),
        ["Beta"] = ("Beta chiusa", "Closed beta"), ["BetaHelp"] = ("Il nuovo motore audio, al posto di Snapcast.", "The new audio engine, replacing Snapcast."),
        ["BetaCodePlaceholder"] = ("Codice beta", "Beta code"), ["BetaUnlock"] = ("Sblocca", "Unlock"), ["BetaUnlocked"] = ("Beta sbloccata su questo PC", "Beta unlocked on this PC"), ["BetaUse"] = ("Usa il motore nuovo", "Use the new engine"),
        ["BetaRequest"] = ("Non hai un codice? Scrivi /beta nel server Discord", "No code yet? Type /beta in the Discord server"),
        ["BetaTag"] = (" (beta)", " (beta)"),
        ["BetaDownloading"] = ("Scaricamento del motore nuovo…", "Downloading the new engine…"),
        ["BetaInstallingMsg"] = ("Installazione del motore nuovo…", "Installing the new engine…"),
        ["BetaUninstalling"] = ("Rimozione del motore beta…", "Removing the beta engine…"),
        ["BetaRestarting"] = ("Riavvio del server…", "Restarting the server…"),
        ["BetaChecking"] = ("Verifica che tutto funzioni…", "Checking that everything works…"),
        ["BetaDone"] = ("Fatto: client e server sono operativi.", "Done: client and server are up and running."),
        ["BetaError"] = ("Non ci sono riuscito: riprova.", "Couldn't do it: try again."),
        ["BetaWindowsOnly"] = ("Per ora solo su Windows.", "Windows only for now."),
        ["ServerTitle"] = ("Server", "Server"), ["ServerSub"] = ("Il computer che riceve AirPlay e distribuisce l'audio alle stanze", "The computer that receives AirPlay and sends audio to every room"),
        ["Running"] = ("Acceso", "Running"), ["Restart"] = ("Riavvia", "Restart"), ["TurnOff"] = ("Spegni", "Turn off"),
        ["Uptime"] = ("Acceso da", "Up for"), ["Clients"] = ("Stanze collegate", "Rooms connected"), ["Version"] = ("Versione Snapcast", "Snapcast version"), ["Address"] = ("Indirizzo", "Address"),
        ["Buffer"] = ("Buffer di sincronia", "Sync buffer"), ["BufferHelp"] = ("Più basso: volume e pausa rispondono prima. Più alto: meno scatti su reti lente.", "Lower: volume and pause react sooner. Higher: fewer dropouts on slow networks."),
        ["AirName"] = ("Nome mostrato in AirPlay", "Name shown in AirPlay"), ["Apply"] = ("Applica", "Apply"),
        ["Delay"] = ("Ritardo per stanza", "Per-room delay"), ["DelayHelp"] = ("Se in una stanza senti l'eco, anticipa o ritarda solo quella.", "If one room echoes, nudge only that one."),
        ["General"] = ("Generale", "General"), ["Autostart"] = ("Avvia con il computer, ridotto nella tray", "Start with the computer, in the tray"),
        ["CloseTray"] = ("Chiudendo la finestra resta attiva", "Keep running when the window is closed"), ["Notify"] = ("Notifica quando cambia il brano", "Notify when the track changes"),
        ["Count"] = ("Conteggio anonimo", "Anonymous count"), ["CountHelp"] = ("Invia al progetto un codice casuale, la versione e quante stanze sono collegate e in riproduzione. Puoi spegnerlo quando vuoi.", "Sends the project a random code, the version and how many rooms are connected and playing. You can turn it off any time."),
        ["CountTitle"] = ("Dati anonimi per far crescere RoomCast", "Anonymous data to help RoomCast grow"), ["CountKeep"] = ("Va bene", "OK"), ["CountOff"] = ("Spegni", "Turn off"),
        ["CountNotice"] = ("Il server invia ogni pochi minuti, e quando cambiano le stanze, solo: un codice casuale, la versione e quante stanze sono collegate e in riproduzione. Servono a capire quanti usano RoomCast e dove migliorarlo. Niente titoli, nomi o password, e l'indirizzo IP non viene salvato.\n\nLasciandolo acceso contribuisci alla crescita del progetto, ma puoi spegnerlo quando vuoi dalla pagina Server.", "Every few minutes, and when rooms change, the server sends only: a random code, its version and how many rooms are connected and playing. It helps us see how many people use RoomCast and where to improve. No titles, names or passwords, and the IP address is not stored.\n\nLeaving it on helps the project grow, but you can turn it off any time from the Server page."),
        ["Discord"] = ("Mostra su Discord cosa ascolti", "Show what you play on Discord"), ["DiscordButtons"] = ("Pulsanti al sito e a GitHub su Discord", "Website and GitHub buttons on Discord"),
        ["Lang"] = ("Lingua", "Language"), ["Shortcuts"] = ("Scorciatoie da tastiera", "Keyboard shortcuts"), ["ShortcutsHelp"] = ("Funzionano anche con l'app ridotta.", "They work while the app is in the background."),
        ["VolUp"] = ("Volume su", "Volume up"), ["VolDown"] = ("Volume giù", "Volume down"), ["MuteKey"] = ("Muto", "Mute"), ["ShowKey"] = ("Mostra la finestra", "Show window"),
        ["Updates"] = ("Aggiornamenti", "Updates"), ["UpToDate"] = ("Hai l'ultima versione", "You're up to date"), ["Check"] = ("Controlla", "Check now"),
        ["Welcome"] = ("Cerco il tuo server…", "Looking for your server…"), ["WelcomeSub"] = ("Non serve scrivere indirizzi. Questo dispositivo e il server devono stare sulla stessa rete di casa.", "No addresses to type. This device and the server must be on the same home network."),
        ["Found"] = ("Trovato", "Found"), ["Connect"] = ("Collega", "Connect"), ["Manual"] = ("Inserisci l'indirizzo a mano", "Enter the address manually"),
    };
}
