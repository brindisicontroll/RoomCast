import AppKit
import SwiftUI

@main
struct RoomCastApp: App {
    @StateObject private var store = Store()
    @StateObject private var speaker = Speaker()

    var body: some Scene {
        Window("RoomCast", id: "main") {
            RootView()
                .environmentObject(store)
                .environmentObject(speaker)
                .preferredColorScheme(.dark)
                .tint(.accent)
                .frame(minWidth: 860, minHeight: 600)
        }
        .defaultSize(width: 1080, height: 720)
        // chiudendo la finestra resta nella barra dei menu e continua a suonare
        MenuBarExtra("RoomCast", systemImage: "hifispeaker.fill") { MenuView().environmentObject(speaker) }
    }
}

struct MenuView: View {
    @EnvironmentObject var speaker: Speaker
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Button(L("Apri RoomCast", "Open RoomCast")) {
            openWindow(id: "main")
            NSApp.activate(ignoringOtherApps: true)
        }
        Button(speaker.on ? L("Ferma audio su questo Mac", "Stop audio on this Mac") : L("Suona su questo Mac", "Play on this Mac")) { speaker.on.toggle() }
        Divider()
        Button(L("Esci", "Quit")) { NSApp.terminate(nil) }
    }
}

struct Page<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) { content }
                .padding(24)
                .frame(maxWidth: 900)
                .frame(maxWidth: .infinity)
        }
        .background(Color.bg)
    }
}

struct RootView: View {
    @EnvironmentObject var store: Store
    @State private var tab = ["server": 1, "settings": 2][Demo.screen ?? ""] ?? 0

    var body: some View {
        Group {
            if store.server.isEmpty || store.needsPassword {
                WelcomeView()
            } else {
                HStack(spacing: 0) {
                    sidebar
                    VStack(spacing: 0) {
                        switch tab {
                        case 1: ServerView()
                        case 2: SettingsView()
                        default: RoomsView()
                        }
                        SpeakerBar()
                    }
                }
            }
        }
        .foregroundStyle(Color.text)
        .background(Color.bg)
        .alert(store.message ?? "", isPresented: Binding(get: { store.message != nil }, set: { if !$0 { store.message = nil } })) {
            Button("OK") {}
        }
        .onAppear { if Demo.screen != nil { Demo.fill(store); Shot.take() } }
        .sheet(isPresented: .constant(Demo.screen == "help")) { HelpView(address: "192.168.1.20") }
        .task(id: store.server) {
            while !Task.isCancelled {
                await store.refresh()
                try? await Task.sleep(nanoseconds: 2_000_000_000)
            }
        }
    }

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 10) {
                Logo()
                Text("RoomCast").font(.title3.bold())
            }
            .padding(.bottom, 18)
            nav(0, L("Stanze", "Rooms"), "square.grid.2x2.fill")
            nav(1, "Server", "server.rack")
            nav(2, L("Impostazioni", "Settings"), "slider.horizontal.3")
            Spacer()
            external("EasySolutions", nil, "https://discord.gg/CVdWTMRxrd", logo: true)
            external("MusicFlow", L("Player musicale, beta", "Music player, beta"), "https://musicflow.stuporeh.cloud")
            HStack(spacing: 8) {
                Circle().fill(store.offline ? Color.bad : Color.ok).frame(width: 8, height: 8)
                Text(store.state?.host ?? store.server).font(.caption).foregroundStyle(Color.muted).lineLimit(1)
            }
            .padding(.top, 8)
        }
        .padding(14)
        .frame(width: 210)
        .background(Color.rail)
    }

    private func nav(_ index: Int, _ title: String, _ icon: String) -> some View {
        Button { tab = index } label: {
            HStack(spacing: 12) {
                Image(systemName: icon).frame(width: 18).foregroundStyle(tab == index ? Color.accent : Color.muted)
                Text(title).foregroundStyle(tab == index ? Color.text : Color.muted)
                Spacer()
            }
            .padding(.horizontal, 12).padding(.vertical, 10)
            .background(tab == index ? Color.raised : .clear, in: RoundedRectangle(cornerRadius: 10))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func external(_ title: String, _ subtitle: String?, _ address: String, logo: Bool = false) -> some View {
        Link(destination: URL(string: address)!) {
            HStack {
                if logo { PartnerLogo() }
                VStack(alignment: .leading, spacing: 1) {
                    Text(title).fontWeight(.semibold).foregroundStyle(Color.text)
                    if let subtitle { Text(subtitle).font(.caption).foregroundStyle(Color.muted) }
                }
                Spacer()
                Image(systemName: "arrow.up.right.square").foregroundStyle(Color.muted)
            }
            .padding(.horizontal, 12).padding(.vertical, 9)
            .background(Color.raised, in: RoundedRectangle(cornerRadius: 10))
        }
    }
}

/// La barra "Questo Mac", come "Questo PC" nell'app Windows.
struct SpeakerBar: View {
    @EnvironmentObject var store: Store
    @EnvironmentObject var speaker: Speaker

    var body: some View {
        let mine = store.state?.clients.first { $0.id == speaker.id && $0.connected }
        HStack(spacing: 14) {
            VStack(alignment: .leading, spacing: 2) {
                Text(L("Questo Mac", "This Mac")).font(.headline)
                Text(note(mine)).font(.caption).foregroundStyle(speaker.airplay || speaker.failed ? Color.accent : Color.muted)
            }
            .frame(width: 250, alignment: .leading)
            if let mine {
                Button { store.toggleMute(mine) } label: { Image(systemName: mine.muted ? "speaker.slash.fill" : "speaker.wave.2.fill").frame(width: 18) }
                    .buttonStyle(Pill(tint: mine.muted ? .accent : .muted))
                LiveSlider(value: Double(mine.volume), label: L("Questo Mac", "This Mac"), onChange: { store.setVolume(mine, Int($0)) })
                Text("\(mine.volume)%").monospacedDigit().frame(width: 44, alignment: .trailing)
            } else {
                Spacer()
            }
            Button(speaker.on ? L("Ferma audio", "Stop audio") : L("Avvia audio", "Start audio")) { speaker.on.toggle() }
                .buttonStyle(Pill(primary: !speaker.on))
                .disabled(speaker.airplay)
        }
        .padding(.horizontal, 22).padding(.vertical, 14)
        .background(Color.card)
        .overlay(alignment: .top) { Rectangle().fill(Color.line).frame(height: 1) }
    }

    private func note(_ mine: Room?) -> String {
        if speaker.airplay { return L("Il Mac trasmette in AirPlay: faccio solo da telecomando", "This Mac is sending AirPlay: remote control only") }
        if !speaker.on { return L("Audio fermo", "Audio stopped") }
        if speaker.failed { return L("Audio interrotto, riprovo…", "Audio stopped, retrying…") }
        return mine?.name ?? L("In attesa di collegamento…", "Waiting to connect…")
    }
}

/// Solo per le schermate di esempio: l'app fotografa la propria finestra ed esce.
enum Shot {
    static func take() {
        guard let path = UserDefaults.standard.string(forKey: "shot") else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 4) {
            let window = NSApp.windows.first { $0.isSheet } ?? NSApp.windows.first { $0.title == "RoomCast" && $0.isVisible }
            if let view = window?.contentView?.superview, let bitmap = view.bitmapImageRepForCachingDisplay(in: view.bounds) {
                view.cacheDisplay(in: view.bounds, to: bitmap)
                try? bitmap.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
            }
            exit(0)
        }
    }
}
