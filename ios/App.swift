import SwiftUI

@main
struct RoomCastApp: App {
    @StateObject private var store = Store()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(store)
                .preferredColorScheme(.dark)
                .tint(.accent)
        }
    }
}

struct RootView: View {
    @EnvironmentObject var store: Store
    @Environment(\.scenePhase) private var phase
    @State private var tab = ["server": 1, "settings": 2][Demo.screen ?? ""] ?? 0

    init() {
        let bar = UITabBarAppearance()
        bar.configureWithOpaqueBackground()
        bar.backgroundColor = UIColor(Color.rail)
        UITabBar.appearance().standardAppearance = bar
        UITabBar.appearance().scrollEdgeAppearance = bar
    }

    var body: some View {
        Group {
            if Demo.screen == "live" {
                LivePreview()
            } else if store.server.isEmpty || store.needsPassword {
                WelcomeView()
            } else {
                TabView(selection: $tab) {
                    RoomsView().tag(0).tabItem { Label(L("Stanze", "Rooms"), systemImage: "square.grid.2x2.fill") }
                    ServerView().tag(1).tabItem { Label("Server", systemImage: "server.rack") }
                    SettingsView().tag(2).tabItem { Label(L("Impostazioni", "Settings"), systemImage: "slider.horizontal.3") }
                }
            }
        }
        .foregroundStyle(Color.text)
        .alert(store.message ?? "", isPresented: Binding(get: { store.message != nil }, set: { if !$0 { store.message = nil } })) {
            Button("OK") {}
        }
        .onAppear { if Demo.screen != nil { Demo.fill(store) } }
        .task { if Demo.screen == "live" { try? await Task.sleep(nanoseconds: 1_000_000_000); await Live.sync(store) } }
        .onChange(of: phase) { now in if now == .background { Live.requested = false } }
        .onChange(of: store.server) { _ in Task { await Live.sync(store) } }
        .sheet(isPresented: .constant(Demo.screen == "help")) { HelpView(address: "192.168.1.20") }
        // aggiorna solo mentre l'app è in primo piano
        .task(id: "\(phase == .active) \(store.server)") {
            while phase == .active && !Task.isCancelled {
                await store.refresh()
                await Live.sync(store)
                try? await Task.sleep(nanoseconds: 2_000_000_000)
            }
        }
    }
}

struct Page<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) { content }
                .padding(18)
                .frame(maxWidth: 640)
                .frame(maxWidth: .infinity)
        }
        .background(Color.bg.ignoresSafeArea())
        .scrollDismissesKeyboard(.interactively)
    }
}
