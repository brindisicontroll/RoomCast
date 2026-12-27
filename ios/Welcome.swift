import SwiftUI

struct Found: Identifiable, Hashable {
    let address: String
    let name: String
    let locked: Bool
    var id: String { address }
}

struct WelcomeView: View {
    @EnvironmentObject var store: Store
    @State private var found: [Found] = []
    @State private var searching = false
    @State private var typed = ""
    @State private var password = ""
    @State private var chosen: Found?
    @State private var help = false
    @State private var pulse = false
    @State private var error: String?

    var body: some View {
        Page {
            VStack(spacing: 14) {
                ZStack {
                    ForEach(0..<3) { i in
                        Circle().stroke(Color.accent.opacity(0.35), lineWidth: 1)
                            .frame(width: 80 + CGFloat(i) * 40, height: 80 + CGFloat(i) * 40)
                            .scaleEffect(searching && pulse ? 1.12 : 1)
                    }
                    Circle().fill(Color.accent).frame(width: 76, height: 76)
                    HStack(spacing: 5) {
                        ForEach(Array([16, 28, 13].enumerated()), id: \.offset) { _, h in Capsule().fill(Color(0x1B1405)).frame(width: 5, height: CGFloat(h)) }
                    }
                }
                .frame(height: 190)
                .animation(.easeInOut(duration: 1).repeatForever(autoreverses: true), value: pulse)
                Text(searching ? L("Cerco il tuo server…", "Looking for your server…") : found.isEmpty ? L("Non trovo il server", "I can't find the server") : L("Trovato", "Found"))
                    .font(.title2.bold())
                Text(L("Questo \(Device.name) e il server devono stare sulla stessa rete di casa.", "This \(Device.name) and the server must be on the same home network."))
                    .font(.subheadline).foregroundStyle(Color.muted).multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity)

            ForEach(found) { server in
                Card {
                    HStack {
                        VStack(alignment: .leading) {
                            Text(server.name).font(.headline)
                            Text("RoomCast · \(server.address)").font(.footnote).foregroundStyle(Color.muted)
                        }
                        Spacer()
                        Button(L("Collega", "Connect")) { choose(server) }.buttonStyle(Pill(primary: true))
                    }
                }
            }

            if let server = chosen {
                Card {
                    Text(L("Password del server", "Server password")).font(.headline)
                    SecureField("Password", text: $password).field()
                    Button(L("Collega", "Connect")) { check(server) }.buttonStyle(Pill(primary: true))
                    Text(L("Resta nel portachiavi del \(Device.name). Viaggia senza cifratura nella rete di casa: usala solo su una rete di cui ti fidi.",
                           "It stays in the \(Device.name) keychain. It travels unencrypted on your home network: only use it on a network you trust."))
                        .font(.footnote).foregroundStyle(Color.muted)
                }
            }

            if let error { Text(error).foregroundStyle(Color.bad) }

            if !searching {
                Card {
                    Text(L("Inserisci l'indirizzo a mano", "Enter the address manually")).font(.headline)
                    TextField("192.168.1.10", text: $typed).addressKeyboard().field()
                    HStack {
                        Button(L("Collega", "Connect")) { manual() }.buttonStyle(Pill())
                        Button(L("Cerca di nuovo", "Search again")) { Task { await search() } }.buttonStyle(Pill())
                    }
                }
                Button(L("Non trovo il server?", "Server not found?")) { help = true }.buttonStyle(.plain).frame(maxWidth: .infinity)
            }
        }
        .sheet(isPresented: $help) { HelpView(address: typed.isEmpty ? store.server : typed) }
        .task {
            if store.needsPassword, let hello = await Api.hello(store.server) {
                chosen = Found(address: store.server, name: hello.name, locked: true)
            }
            await search()
        }
    }

    private func choose(_ server: Found) {
        error = nil
        if server.locked {
            chosen = server
            password = ""
        } else {
            store.connect(server.address, password: "")
        }
    }

    private func check(_ server: Found) {
        let secret = password
        Task {
            do {
                _ = try await Api(host: server.address, password: secret).state()
                store.connect(server.address, password: secret)
            } catch ApiError.password {
                error = L("Password errata", "Wrong password")
            } catch {
                self.error = L("Server non raggiungibile", "Server unreachable")
            }
        }
    }

    private func manual() {
        let host = typed.trimmingCharacters(in: .whitespaces)
        Task {
            if let hello = await Api.hello(host) { choose(Found(address: host, name: hello.name, locked: hello.locked)) }
            else { error = L("Non risponde. Controlla l'indirizzo.", "No answer. Check the address.") }
        }
    }

    private func search() async {
        if Demo.screen != nil {
            found = [Found(address: "192.168.1.20", name: "raspberrypi", locked: false)]
            return
        }
        searching = true
        pulse = true
        found = []
        let hosts = Network.myAddresses().compactMap(Network.subnet).flatMap { base in (1...254).map { "\(base).\($0)" } }
        // a gruppi, per non aprire centinaia di connessioni insieme
        for start in stride(from: 0, to: hosts.count, by: 48) {
            await withTaskGroup(of: Found?.self) { group in
                for host in hosts[start..<min(start + 48, hosts.count)] {
                    group.addTask {
                        guard let hello = await Api.hello(host) else { return nil }
                        return Found(address: host, name: hello.name, locked: hello.locked)
                    }
                }
                for await server in group {
                    if let server, !found.contains(server) { found.append(server) }
                }
            }
        }
        searching = false
        pulse = false
    }
}

struct HelpView: View {
    @State var address: String
    @State private var result = ""
    @State private var good = false
    @Environment(\.dismiss) private var dismiss
    private let restart = "sudo systemctl restart snapserver"

    var body: some View {
        let mine = Network.myAddresses()
        Page {
            HStack {
                Text(L("Non trovo il server", "Server not found")).font(.title.bold())
                Spacer()
                Button(L("Chiudi", "Close")) { dismiss() }.buttonStyle(Pill())
            }
            step(1, L("Stessa rete", "Same network"),
                 L("Indirizzo di questo \(Device.name): ", "This \(Device.name)'s address: ") + (mine.isEmpty ? L("nessuno, accendi il Wi-Fi", "none, turn on Wi-Fi") : mine.joined(separator: ", ")))
            if let theirs = Network.subnet(address), !mine.isEmpty, !mine.compactMap(Network.subnet).contains(theirs) {
                Text(L("Il server \(address) sembra su una rete diversa. Collega entrambi allo stesso router.", "The server \(address) looks like it is on a different network. Connect both to the same router."))
                    .foregroundStyle(Color.bad)
            }
            step(2, L("Ospiti e VPN", "Guests and VPN"), L("Spegni la VPN. Non usare la rete ospiti né un ripetitore con rete separata.", "Turn off the VPN. Do not use the guest network or a repeater with a separate network."))
            step(3, L("Rete locale", "Local network"), Device.name == "Mac" ? L("In Impostazioni di Sistema > Privacy e sicurezza > Rete locale, RoomCast deve essere acceso.", "In System Settings > Privacy & Security > Local Network, RoomCast must be on.") : L("In Impostazioni > RoomCast, il permesso Rete locale deve essere acceso.", "In Settings > RoomCast, the Local Network permission must be on."))
            Card {
                Text(L("Prova l'indirizzo", "Test the address")).font(.headline)
                TextField("192.168.1.10", text: $address).addressKeyboard().field()
                Button(L("Prova", "Test")) {
                    Task {
                        result = L("Provo…", "Testing…"); good = false
                        good = await Api.hello(address.trimmingCharacters(in: .whitespaces)) != nil
                        result = good ? L("Raggiungibile: il server risponde.", "Reachable: the server answers.") : L("Non risponde. Controlla che il server sia acceso.", "No answer. Check the server is on.")
                    }
                }.buttonStyle(Pill(primary: true))
                if !result.isEmpty { Text(result).foregroundStyle(good ? Color.ok : Color.muted) }
            }
            Card {
                Text(L("Sul server", "On the server")).font(.headline)
                Text(L("Se Snapcast è fermo, esegui questo comando. Non farlo mentre qualcuno ascolta.", "If Snapcast is stopped, run this command. Not while someone is listening.")).foregroundStyle(Color.muted)
                Text(restart).font(.system(.footnote, design: .monospaced)).textSelection(.enabled)
                Button(L("Copia il comando", "Copy the command")) { Device.copy(restart) }.buttonStyle(Pill())
                Text(L("Con un firewall, lascia aperte le porte 8780, 1704 e 1705 nella rete di casa.", "With a firewall, keep ports 8780, 1704 and 1705 open on your home network.")).font(.footnote).foregroundStyle(Color.muted)
            }
            Button(L("Copia diagnostica", "Copy diagnostics")) {
                let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "?"
                Device.copy("RoomCast \(version)\n\(Device.system)\n\(Device.name): \(mine.joined(separator: ", "))\nServer: \(Api.valid(address) ? address : "-")\n\(result)")
            }.buttonStyle(Pill())
        }
        .foregroundStyle(Color.text)
        #if os(macOS)
        .frame(width: 520, height: 620)
        #endif
    }

    private func step(_ n: Int, _ title: String, _ text: String) -> some View {
        Card {
            Text("\(n). \(title)").font(.headline)
            Text(text).foregroundStyle(Color.muted)
        }
    }
}
