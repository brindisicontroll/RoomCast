import SwiftUI

struct ServerView: View {
    @EnvironmentObject var store: Store
    @State private var serverName = ""
    @State private var airName = ""
    @State private var buffer = 1000.0
    @State private var confirm: (() -> Void)?

    var body: some View {
        Page {
            Text("Server").font(.largeTitle.bold())
            Text(L("Il computer che riceve AirPlay e distribuisce l'audio alle stanze", "The computer that receives AirPlay and sends audio to every room"))
                .foregroundStyle(Color.muted)
            if let state = store.state {
                status(state)
                Card {
                    Text(L("Nome del server", "Server name")).font(.headline)
                    TextField("", text: $serverName).field()
                    Button(L("Applica", "Apply")) { store.act("serverName", value: serverName) }.buttonStyle(Pill())
                }
                Card {
                    Text(L("Buffer di sincronia", "Sync buffer")).font(.headline)
                    Text(L("Più basso: volume e pausa rispondono prima. Più alto: meno scatti su reti lente.", "Lower: volume and pause react sooner. Higher: fewer dropouts on slow networks."))
                        .font(.footnote).foregroundStyle(Color.muted)
                    HStack {
                        LiveSlider(value: buffer, range: 100...5000, label: "Buffer", onChange: { buffer = ($0 / 50).rounded() * 50 })
                        Text("\(Int(buffer)) ms").monospacedDigit()
                    }
                    Button(L("Applica", "Apply")) { let ms = Int(buffer); confirm = { store.act("buffer", value: ms) } }.buttonStyle(Pill())
                }
                Card {
                    Text(L("Nome mostrato in AirPlay", "Name shown in AirPlay")).font(.headline)
                    TextField("", text: $airName).field()
                    Button(L("Applica", "Apply")) { let text = airName; confirm = { store.act("airplayName", value: text) } }.buttonStyle(Pill(primary: true))
                }
                Card {
                    Text(L("Ritardo per stanza", "Per-room delay")).font(.headline)
                    Text(L("Se in una stanza senti l'eco, anticipa o ritarda solo quella.", "If one room echoes, nudge only that one.")).font(.footnote).foregroundStyle(Color.muted)
                    ForEach(state.clients.filter(\.connected)) { room in
                        HStack {
                            Text(room.name)
                            Spacer()
                            Text("\(room.latency) ms").foregroundStyle(Color.muted).monospacedDigit()
                        }
                        LiveSlider(value: Double(room.latency), range: -1000...1000, label: room.name, onChange: { store.setLatency(room, Int($0)) })
                    }
                }
                Card {
                    Toggle(L("Conteggio anonimo", "Anonymous count"), isOn: Binding(
                        get: { store.state?.telemetry ?? false },
                        set: { store.state?.telemetry = $0; store.act("telemetry", value: $0) }))
                    .toggleStyle(.switch)
                    Text(L("Il server invia un codice casuale, la versione e quante stanze sono collegate e in riproduzione. Niente titoli, nomi o password.",
                           "The server sends a random code, its version and how many rooms are connected and playing. No titles, names or passwords."))
                        .font(.footnote).foregroundStyle(Color.muted)
                }
            } else {
                ProgressView()
            }
        }
        .onAppear(perform: load)
        .onChange(of: store.state?.host) { _ in load() }
        .alert(L("La musica si interrompe per qualche secondo. Continuo?", "Music stops for a few seconds. Continue?"),
               isPresented: Binding(get: { confirm != nil }, set: { if !$0 { confirm = nil } })) {
            Button(L("Annulla", "Cancel"), role: .cancel) {}
            Button(L("Continua", "Continue")) { confirm?() }
        }
    }

    private func status(_ state: ServerState) -> some View {
        Card {
            HStack {
                Circle().fill(state.running ? Color.ok : Color.bad).frame(width: 11, height: 11)
                Text(state.running ? L("Acceso", "Running") : L("Spento", "Stopped")).font(.title3.bold())
                Spacer()
                if state.running {
                    Button(L("Riavvia", "Restart")) { confirm = { store.act("service", value: "restart") } }.buttonStyle(Pill())
                    Button(L("Spegni", "Turn off")) { confirm = { store.act("service", value: "stop") } }.buttonStyle(Pill(tint: .bad))
                } else {
                    Button(L("Accendi", "Turn on")) { store.act("service", value: "start") }.buttonStyle(Pill(primary: true))
                }
            }
            LazyVGrid(columns: [GridItem(.flexible(), alignment: .leading), GridItem(.flexible(), alignment: .leading)], spacing: 12) {
                fact(L("Acceso da", "Up for"), uptime(state.uptime ?? 0))
                fact(L("Stanze collegate", "Rooms connected"), "\(state.clients.filter(\.connected).count)")
                fact(L("Versione Snapcast", "Snapcast version"), state.snapcast.flatMap { $0.isEmpty ? nil : $0 } ?? "—")
                fact(L("Indirizzo", "Address"), state.ip.flatMap { $0.isEmpty ? nil : $0 } ?? store.server)
            }
        }
    }

    private func fact(_ title: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.footnote).foregroundStyle(Color.muted)
            Text(value).fontWeight(.semibold)
        }
    }

    private func uptime(_ s: Int) -> String {
        s >= 86400 ? "\(s / 86400) \(L("g", "d")) \(s % 86400 / 3600) h" : "\(s / 3600) h \(s % 3600 / 60) min"
    }

    private func load() {
        serverName = store.state?.host ?? ""
        airName = store.state?.airplayName ?? ""
        buffer = Double(store.state?.buffer ?? 1000)
    }
}

struct SettingsView: View {
    @EnvironmentObject var store: Store
    @State private var help = false
    #if os(iOS)
    @AppStorage("live") private var live = true
    #endif

    var body: some View {
        Page {
            Text(L("Impostazioni", "Settings")).font(.largeTitle.bold())
            Card {
                Text("Server").font(.headline)
                Text(store.server).foregroundStyle(Color.muted)
                Button(L("Cambia server", "Change server")) { store.forget() }.buttonStyle(Pill())
            }
            #if os(iOS)
            Card {
                Toggle(isOn: $live) { Text(L("Schermata di blocco", "Lock screen")).font(.headline) }
                    .onChange(of: live) { _ in Task { await Live.sync(store) } }
                Text(L("Volume e muto delle stanze senza aprire l'app.", "Room volume and mute without opening the app.")).font(.footnote).foregroundStyle(Color.muted)
            }
            #endif
            Card {
                Text(L("Problemi di connessione", "Connection problems")).font(.headline)
                Button(L("Apri", "Open")) { help = true }.buttonStyle(Pill())
            }
            Card {
                link("EasySolutions", nil, "https://discord.gg/CVdWTMRxrd", logo: true)
                link("MusicFlow", L("Player musicale, beta", "Music player, beta"), "https://musicflow.stuporeh.cloud")
                link(L("Offrimi un caffè", "Buy me a coffee"), "Ko-fi", "https://ko-fi.com/brindisicontroll")
            }
            Card {
                Text(L("Informazioni", "About")).font(.headline)
                Text(L("Un progetto di brindisicontroll × EasySolutions · GPL-3.0", "A project by brindisicontroll × EasySolutions · GPL-3.0")).foregroundStyle(Color.muted)
                link("EasySolutions", "easysolutions.brindisicontroll.eu", "https://easysolutions.brindisicontroll.eu/roomcast")
            }
        }
        .sheet(isPresented: $help) { HelpView(address: store.server) }
    }

    private func link(_ title: String, _ subtitle: String?, _ address: String, logo: Bool = false) -> some View {
        Link(destination: URL(string: address)!) {
            HStack {
                if logo { PartnerLogo() }
                VStack(alignment: .leading) {
                    Text(title).fontWeight(.semibold).foregroundStyle(Color.text)
                    if let subtitle { Text(subtitle).font(.footnote).foregroundStyle(Color.muted) }
                }
                Spacer()
                Image(systemName: "arrow.up.right.square").foregroundStyle(Color.muted)
            }
            .padding(.vertical, 4)
        }
    }
}
