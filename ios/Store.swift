import SwiftUI

@MainActor
final class Store: ObservableObject {
    @AppStorage("server") var server = ""
    @Published var state: ServerState?
    @Published var cover: PlatformImage?
    @Published var needsPassword = false
    @Published var offline = false
    @Published var message: String?
    @Published var group = ""

    private var coverKey: String?
    private var holdUntil = Date.distantPast
    private var queued: [String: (String, String?, Any?)] = [:]
    private var sending: Set<String> = []
    private var groupBase: [String: Int]?
    private var groupAverage = 0

    private var api: Api { Api(host: server, password: Keychain.read(server)) }

    func connect(_ host: String, password: String) {
        Keychain.save(host, password)
        state = nil; cover = nil; coverKey = nil; needsPassword = false; offline = false; group = ""
        queued = [:]
        server = host
    }

    func forget() {
        server = ""
        state = nil
    }

    func refresh() async {
        if Demo.screen != nil { return }
        guard !server.isEmpty else { return }
        let asked = server
        do {
            let next = try await api.state()
            guard asked == server else { return }
            offline = false; needsPassword = false
            // mentre trascini non sovrascrivo quello che vedi
            if Date() < holdUntil || !sending.isEmpty { return }
            state = next
            if next.track?.cover != coverKey {
                coverKey = next.track?.cover
                cover = coverKey == nil ? nil : PlatformImage(data: (try? await api.cover()) ?? Data())
            }
        } catch ApiError.password {
            needsPassword = true
        } catch {
            offline = true
        }
    }

    /// Un comando per volta per ogni cosa: vince sempre l'ultimo valore.
    func act(_ action: String, id: String? = nil, value: Any? = nil) {
        if Demo.screen != nil { return }
        let key = action + (id ?? "")
        queued[key] = (action, id, value)
        holdUntil = Date().addingTimeInterval(1.2)
        guard !sending.contains(key) else { return }
        sending.insert(key)
        Task {
            while let (a, i, v) = queued.removeValue(forKey: key) {
                do { try await api.act(a, id: i, value: v) }
                catch ApiError.password { needsPassword = true }
                catch ApiError.server(let text) { message = text }
                catch { offline = true }
                try? await Task.sleep(nanoseconds: 60_000_000)
            }
            sending.remove(key)
        }
    }

    var rooms: [Room] {
        let all = state?.clients ?? []
        guard let zone = state?.groups?.first(where: { $0.name == group }) else { return all }
        return all.filter { zone.rooms.contains($0.id) }
    }

    var groupVolume: Int {
        let up = rooms.filter(\.connected)
        return up.isEmpty ? 0 : Int((Double(up.map(\.volume).reduce(0, +)) / Double(up.count)).rounded())
    }

    private func edit(_ id: String, _ change: (inout Room) -> Void) {
        guard let i = state?.clients.firstIndex(where: { $0.id == id }) else { return }
        change(&state!.clients[i])
    }

    func setVolume(_ room: Room, _ value: Int) {
        guard value != room.volume else { return }
        edit(room.id) { $0.volume = value }
        act("volume", id: room.id, value: value)
    }

    /// Il gruppo mantiene le differenze tra le stanze; i valori di partenza restano fissi finché trascini.
    func setGroupVolume(_ value: Int) {
        let up = rooms.filter(\.connected)
        guard !up.isEmpty else { return }
        if groupBase == nil {
            groupBase = Dictionary(up.map { ($0.id, $0.volume) }, uniquingKeysWith: { a, _ in a })
            groupAverage = groupVolume
        }
        for room in up {
            guard let from = groupBase?[room.id] else { continue }
            setVolume(room, min(max(from + value - groupAverage, 0), 100))
        }
    }

    func endGroupDrag() { groupBase = nil }

    func toggleMute(_ room: Room) {
        edit(room.id) { $0.muted.toggle() }
        act("mute", id: room.id, value: !room.muted)
    }

    func setLatency(_ room: Room, _ value: Int) {
        edit(room.id) { $0.latency = value }
        act("latency", id: room.id, value: value)
    }

    func saveGroups(_ groups: [Zone]) {
        state?.groups = groups
        act("groups", value: groups.map { ["name": $0.name, "rooms": $0.rooms] as [String: Any] })
    }
}
