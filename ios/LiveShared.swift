#if os(iOS)
import ActivityKit
import AppIntents
import Foundation

/// Quello che mostra la scheda sulla schermata di blocco.
@available(iOS 16.2, *)
struct RoomCastAttributes: ActivityAttributes {
    struct Speaker: Codable, Hashable {
        var id: String
        var name: String
        var volume: Int
        var muted: Bool
    }

    struct ContentState: Codable, Hashable {
        var title: String
        var rooms: [Speaker]
        var selected: String?     // nil = tutte le stanze
        var page = 0
        var offline = false

        var target: Speaker? { rooms.first { $0.id == selected } }
        var volume: Int {
            if let target { return target.volume }
            return rooms.isEmpty ? 0 : Int((Double(rooms.map(\.volume).reduce(0, +)) / Double(rooms.count)).rounded())
        }
        var muted: Bool { target?.muted ?? (!rooms.isEmpty && rooms.allSatisfy(\.muted)) }

        /// Prende stanze e brano dal server, tenendo la stanza scelta.
        mutating func take(_ server: ServerState) {
            // il limite di iOS è 4 KB per aggiornamento
            rooms = server.clients.filter(\.connected).prefix(12).map { Speaker(id: $0.id, name: String($0.name.prefix(20)), volume: $0.volume, muted: $0.muted) }
            title = String([server.track?.title, server.track?.artist].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " — ").prefix(80))
            if title.isEmpty { title = String((server.host ?? "").prefix(40)) }
            if target == nil { selected = nil }
            offline = false
        }
    }

    var server: String
}

/// Un tocco su un pulsante della scheda. Gira nel processo dell'app, anche a telefono bloccato.
@available(iOS 17.0, *)
struct RoomCastLiveIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "RoomCast"
    static var isDiscoverable = false

    @Parameter(title: "Action") var action: String
    @Parameter(title: "Room") var room: String

    init() {}
    init(_ action: String, _ room: String = "") {
        self.action = action
        self.room = room
    }

    func perform() async throws -> some IntentResult {
        guard let activity = Activity<RoomCastAttributes>.activities.first else { return .result() }
        var state = activity.content.state
        switch action {
        case "select":
            state.selected = room.isEmpty ? nil : room
        case "page":
            state.page += 1
        default:
            let host = activity.attributes.server
            let api = Api(host: host, password: Keychain.read(host))
            do {
                // si parte sempre dai volumi veri del server: la scheda può essere vecchia
                var server = try await api.state()
                state.take(server)
                let chosen = state.selected
                let step = action == "up" ? 5 : -5
                let mute = !state.muted
                for i in server.clients.indices where server.clients[i].connected && (chosen == nil || server.clients[i].id == chosen) {
                    let client = server.clients[i]
                    if action == "mute" {
                        server.clients[i].muted = mute
                        try await api.act("mute", id: client.id, value: mute)
                    } else if action == "up" || action == "down" {
                        let volume = min(max(client.volume + step, 0), 100)
                        server.clients[i].volume = volume
                        try await api.act("volume", id: client.id, value: volume)
                    }
                }
                state.take(server)
            } catch {
                state.offline = true
            }
        }
        await activity.update(ActivityContent(state: state, staleDate: Date().addingTimeInterval(900)))
        return .result()
    }
}
#endif
