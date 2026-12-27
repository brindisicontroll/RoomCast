#if os(iOS)
import AppIntents
import SwiftUI

/// Un pulsante che funziona sulla schermata di blocco (da iOS 17; prima è solo un'indicazione).
@available(iOS 16.2, *)
struct LiveButton<Label: View>: View {
    let action: String
    var room = ""
    @ViewBuilder var label: Label

    var body: some View {
        if #available(iOS 17.0, *) {
            Button(intent: RoomCastLiveIntent(action, room)) { label }.buttonStyle(.plain)
        } else {
            label
        }
    }
}

struct MiniLogo: View {
    var body: some View {
        HStack(spacing: 2.5) {
            ForEach(Array([8, 14, 6].enumerated()), id: \.offset) { _, h in
                Capsule().fill(Color.accent).frame(width: 2.5, height: CGFloat(h))
            }
        }
    }
}

/// La barra grande con l'altoparlante che scorre sul volume.
struct LiveBar: View {
    let volume: Int
    let muted: Bool

    var body: some View {
        GeometryReader { area in
            let knob: CGFloat = 24
            let x = (area.size.width - knob) * CGFloat(volume) / 100
            ZStack(alignment: .leading) {
                Capsule().fill(Color.track).frame(height: 9)
                Capsule().fill(muted ? Color.muted : Color.accent).frame(width: x + knob / 2, height: 9)
                Circle().fill(Color.text).frame(width: knob, height: knob)
                    .overlay(Image(systemName: muted ? "speaker.slash.fill" : "hifispeaker.fill").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.bg))
                    .offset(x: x)
            }
            .frame(height: knob)
        }
        .frame(height: 24)
    }
}

@available(iOS 16.2, *)
struct LiveControls: View {
    let state: RoomCastAttributes.ContentState

    var body: some View {
        HStack(spacing: 8) {
            round("minus", "down", L("Abbassa", "Volume down"))
            round(state.muted ? "speaker.slash.fill" : "speaker.wave.2.fill", "mute", L("Muto", "Mute"), on: state.muted)
            round("plus", "up", L("Alza", "Volume up"))
        }
    }

    private func round(_ icon: String, _ action: String, _ name: String, on: Bool = false) -> some View {
        LiveButton(action: action) {
            Image(systemName: icon).font(.system(size: 15, weight: .bold))
                .frame(width: 40, height: 34)
                .foregroundStyle(on ? Color.bg : Color.text)
                .background(on ? Color.accent : Color.raised, in: RoundedRectangle(cornerRadius: 11))
                .accessibilityLabel(name)
        }
    }
}

/// "Tutte" e le stanze, tre alla volta.
@available(iOS 16.2, *)
struct LiveRooms: View {
    let state: RoomCastAttributes.ContentState

    var body: some View {
        let pages = max(1, (state.rooms.count + 2) / 3)
        let first = (state.page % pages) * 3
        HStack(spacing: 6) {
            chip(L("Tutte", "All"), "", selected: state.selected == nil, detail: nil, muted: false)
                .frame(width: 54)
            ForEach(state.rooms.dropFirst(first).prefix(3), id: \.id) { room in
                chip(room.name, room.id, selected: state.selected == room.id, detail: room.volume, muted: room.muted)
            }
            if pages > 1 {
                LiveButton(action: "page") {
                    Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold))
                        .frame(width: 26, height: 34)
                        .background(Color.raised, in: RoundedRectangle(cornerRadius: 10))
                        .accessibilityLabel(L("Altre stanze", "More rooms"))
                }
            }
        }
    }

    private func chip(_ name: String, _ id: String, selected: Bool, detail: Int?, muted: Bool) -> some View {
        LiveButton(action: "select", room: id) {
            VStack(spacing: 0) {
                Text(name).font(.system(size: 11, weight: .semibold)).lineLimit(1)
                if muted {
                    Image(systemName: "speaker.slash.fill").font(.system(size: 9))
                } else if let detail {
                    Text("\(detail)%").font(.system(size: 10).monospacedDigit()).opacity(0.75)
                }
            }
            .frame(maxWidth: .infinity, minHeight: 34, maxHeight: 34)
            .padding(.horizontal, 3)
            .foregroundStyle(selected ? Color.accent : Color.text)
            .background(selected ? Color.accent.opacity(0.18) : Color.raised, in: RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(selected ? Color.accent : .clear, lineWidth: 1))
        }
    }
}

@available(iOS 16.2, *)
struct LiveCard: View {
    let state: RoomCastAttributes.ContentState
    var stale = false

    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            HStack(spacing: 7) {
                MiniLogo()
                Text("RoomCast").font(.system(size: 13, weight: .bold))
                Spacer(minLength: 8)
                Circle().fill(state.offline ? Color.bad : stale ? Color.muted : Color.ok).frame(width: 7, height: 7)
                Text(state.offline ? L("Server non raggiungibile", "Server unreachable") : state.title)
                    .font(.system(size: 12)).foregroundStyle(Color.muted).lineLimit(1)
            }
            HStack {
                VStack(alignment: .leading, spacing: -2) {
                    Text("\(state.volume)%").font(.system(size: 26, weight: .heavy).monospacedDigit())
                    Text(state.target?.name ?? L("Tutte le stanze", "All rooms")).font(.system(size: 11)).foregroundStyle(Color.muted).lineLimit(1)
                }
                Spacer()
                LiveControls(state: state)
            }
            LiveBar(volume: state.volume, muted: state.muted)
            LiveRooms(state: state)
        }
        .padding(13)
        .foregroundStyle(Color.text)
        .background(LinearGradient(colors: [Color(0x3A2A2E), Color(0x14161C)], startPoint: .topLeading, endPoint: .bottomTrailing))
    }
}
#endif
