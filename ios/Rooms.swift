import SwiftUI

struct RoomsView: View {
    @EnvironmentObject var store: Store
    @State private var renaming: Room?
    @State private var name = ""
    @State private var editing: GroupEdit?

    var body: some View {
        Page {
            // sul Mac logo e stato del server sono già nella barra laterale
            #if os(iOS)
            HStack(spacing: 10) {
                Logo()
                Text("RoomCast").font(.title3.bold())
                Spacer()
                Circle().fill(store.offline ? Color.bad : Color.ok).frame(width: 8, height: 8)
                Text(store.offline ? L("Server non raggiungibile", "Server unreachable") : store.state?.host ?? "").font(.footnote).foregroundStyle(Color.muted)
            }
            #endif
            nowPlaying
            groups
            if !store.rooms.filter(\.connected).isEmpty {
                Card {
                    HStack {
                        Text(L("Volume del gruppo", "Group volume")).font(.headline)
                        Spacer()
                        Text("\(store.groupVolume)%").fontWeight(.semibold).monospacedDigit()
                    }
                    LiveSlider(value: Double(store.groupVolume), label: L("Volume del gruppo", "Group volume"),
                               onChange: { store.setGroupVolume(Int($0)) }, onEnd: { store.endGroupDrag() })
                }
            }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: Device.name == "Mac" ? 300 : 280), spacing: 14)], spacing: 14) {
                ForEach(store.rooms) { room in card(room) }
            }
        }
        .alert(L("Nome della stanza", "Room name"), isPresented: Binding(get: { renaming != nil }, set: { if !$0 { renaming = nil } })) {
            TextField("", text: $name)
            Button(L("Annulla", "Cancel"), role: .cancel) {}
            Button(L("Salva", "Save")) {
                let text = name.trimmingCharacters(in: .whitespaces)
                if let room = renaming, !text.isEmpty { store.act("rename", id: room.id, value: text) }
            }
        }
        .sheet(item: $editing) { GroupSheet(edit: $0) }
    }

    private var nowPlaying: some View {
        let track = store.state?.track
        return HStack(spacing: 16) {
            if let image = store.cover {
                Image(platform: image).resizable().scaledToFill().frame(width: 96, height: 96).clipShape(RoundedRectangle(cornerRadius: 12))
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(track == nil ? L("Niente in riproduzione", "Nothing playing") : L("In riproduzione via AirPlay", "Playing over AirPlay"))
                    .font(.footnote).foregroundStyle(Color.muted)
                Text(track?.title ?? store.state?.airplayName ?? "RoomCast").font(.title3.bold()).lineLimit(2)
                Text(track.map { [$0.artist, $0.album].compactMap { $0 }.joined(separator: " — ") }
                     ?? L("Scegli il server in AirPlay dal tuo iPhone o Mac", "Pick the server in AirPlay on your iPhone or Mac"))
                    .font(.subheadline).foregroundStyle(Color.muted).lineLimit(2)
            }
            Spacer(minLength: 0)
        }
        .padding(18)
        .background(LinearGradient(colors: [Color(0x3A2A2E), Color(0x1B1E26)], startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var groups: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                chip(L("Tutta la casa", "Whole home"), "")
                ForEach(store.state?.groups ?? [], id: \.self) { zone in
                    chip(zone.name, zone.name)
                        .contextMenu { Button(L("Modifica", "Edit")) { editing = GroupEdit(original: zone) } }
                }
                Button(L("+ Nuovo gruppo", "+ New group")) { editing = GroupEdit(original: nil) }.buttonStyle(Pill())
            }
        }
    }

    private func chip(_ title: String, _ value: String) -> some View {
        Button(title) { store.group = value }
            .buttonStyle(Pill(tint: store.group == value ? .accent : .text))
    }

    private func card(_ room: Room) -> some View {
        Card {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 2) {
                    Button(room.name) { name = room.name; renaming = room }.buttonStyle(.plain).font(.headline).foregroundStyle(Color.text)
                    Text(room.connected ? room.os ?? "" : L("Non collegata", "Offline")).font(.footnote).foregroundStyle(Color.muted)
                }
                Spacer()
                Text(room.muted ? L("Muto", "Muted") : "\(room.volume)%").font(.subheadline).foregroundStyle(Color.muted).monospacedDigit()
            }
            HStack(spacing: 12) {
                LiveSlider(value: Double(room.volume), label: room.name, onChange: { store.setVolume(room, Int($0)) })
                Button { store.toggleMute(room) } label: {
                    Image(systemName: room.muted ? "speaker.slash.fill" : "speaker.wave.2.fill").frame(width: 20, height: 20)
                }
                .buttonStyle(Pill(tint: room.muted ? .accent : .muted))
                .accessibilityLabel(room.muted ? L("Riattiva", "Unmute") : L("Muto", "Mute"))
            }
        }
        .disabled(!room.connected)
        .opacity(room.connected ? 1 : 0.5)
    }
}

struct GroupEdit: Identifiable {
    let original: Zone?
    var id: String { original?.name ?? "+" }
}

struct GroupSheet: View {
    let edit: GroupEdit
    @EnvironmentObject var store: Store
    @Environment(\.dismiss) private var dismiss
    @State private var name = ""
    @State private var picked: Set<String> = []

    var body: some View {
        Page {
            Text(edit.original == nil ? L("Nuovo gruppo", "New group") : L("Modifica gruppo", "Edit group")).font(.title2.bold())
            TextField(L("Nome del gruppo", "Group name"), text: $name).field()
            ForEach(store.state?.clients ?? []) { room in
                Button {
                    if picked.contains(room.id) { picked.remove(room.id) } else { picked.insert(room.id) }
                } label: {
                    HStack {
                        Text(room.name)
                        Spacer()
                        Image(systemName: picked.contains(room.id) ? "checkmark.circle.fill" : "circle").foregroundStyle(Color.accent)
                    }
                }
                .buttonStyle(.plain)
                .foregroundStyle(Color.text)
                .padding(14)
                .background(Color.card, in: RoundedRectangle(cornerRadius: 12))
            }
            HStack {
                Button(L("Salva", "Save")) { save(Zone(name: String(name.trimmingCharacters(in: .whitespaces).prefix(30)), rooms: Array(picked))) }
                    .buttonStyle(Pill(primary: true))
                    .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty || picked.isEmpty)
                Button(L("Annulla", "Cancel")) { dismiss() }.buttonStyle(Pill())
                Spacer()
                if edit.original != nil { Button(L("Elimina", "Delete")) { save(nil) }.buttonStyle(Pill(tint: .bad)) }
            }
        }
        .foregroundStyle(Color.text)
        #if os(macOS)
        .frame(width: 420, height: 480)
        #endif
        .onAppear {
            name = edit.original?.name ?? ""
            picked = Set(edit.original?.rooms ?? [])
        }
    }

    private func save(_ zone: Zone?) {
        var all = store.state?.groups ?? []
        let index = all.firstIndex { $0.name == edit.original?.name }
        if let index { all.remove(at: index) }
        if let zone {
            all.removeAll { $0.name == zone.name }
            all.insert(zone, at: min(index ?? all.count, all.count))
        }
        store.group = zone?.name ?? ""
        store.saveGroups(all)
        dismiss()
    }
}
