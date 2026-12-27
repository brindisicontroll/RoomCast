#if os(iOS)
import ActivityKit
import SwiftUI

/// Apre, aggiorna e chiude la scheda sulla schermata di blocco.
@MainActor
enum Live {
    /// Se la chiudi con un gesto non ricompare finché non riapri l'app.
    static var requested = false

    static var enabled: Bool { UserDefaults.standard.object(forKey: "live") as? Bool ?? true }

    static func sync(_ store: Store) async {
        guard #available(iOS 16.2, *) else { return }
        var activities = Activity<RoomCastAttributes>.activities
        if !enabled || store.server.isEmpty || store.needsPassword {
            for old in activities { await old.end(nil, dismissalPolicy: .immediate) }
            requested = false
            return
        }
        for old in activities where old.attributes.server != store.server {
            await old.end(nil, dismissalPolicy: .immediate)
            requested = false
        }
        activities = activities.filter { $0.attributes.server == store.server }
        guard let server = store.state else { return }
        var state = activities.first?.content.state ?? .init(title: "", rooms: [])
        state.take(server)
        state.offline = store.offline
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(900))
        if let current = activities.first {
            if current.content.state != state { await current.update(content) }
        } else if !requested && ActivityAuthorizationInfo().areActivitiesEnabled {
            // a telefono bloccato i pulsanti devono poter leggere la password
            if Demo.screen == nil { Keychain.save(store.server, Keychain.read(store.server)) }
            do {
                _ = try Activity.request(attributes: RoomCastAttributes(server: store.server), content: content)
                requested = true
            } catch {
                print("Live Activity: \(error)")
            }
        }
    }
}

/// Anteprima per le schermate di esempio.
struct LivePreview: View {
    var body: some View {
        if #available(iOS 16.2, *) {
            VStack(spacing: 22) {
                Spacer()
                card(nil, muted: false)
                card("b", muted: true)
                Spacer()
            }
            .padding(14)
            .background(Color.black.ignoresSafeArea())
        }
    }

    @available(iOS 16.2, *)
    private func card(_ selected: String?, muted: Bool) -> some View {
        var state = RoomCastAttributes.ContentState(title: "Sere d'agosto — Luna Parco", rooms: [
            .init(id: "a", name: L("Salotto", "Living room"), volume: 55, muted: false),
            .init(id: "b", name: L("Cucina", "Kitchen"), volume: 38, muted: muted),
            .init(id: "c", name: L("Studio", "Office"), volume: 62, muted: false),
            .init(id: "d", name: L("Camera", "Bedroom"), volume: 30, muted: false)])
        state.selected = selected
        return LiveCard(state: state).clipShape(RoundedRectangle(cornerRadius: 24))
    }
}
#endif
