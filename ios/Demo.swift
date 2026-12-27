import SwiftUI

/// Dati di esempio per le schermate: si attiva solo avviando l'app con "-demo <schermata>".
enum Demo {
    static let screen = UserDefaults.standard.string(forKey: "demo")

    @MainActor static func fill(_ store: Store) {
        let room = { (id: String, name: String, os: String, volume: Int) in
            Room(id: id, name: name, os: os, connected: true, volume: volume, muted: false, latency: 0)
        }
        store.server = screen == "welcome" ? "" : "192.168.1.20"
        store.state = ServerState(roomcast: "0.3.7", host: "raspberrypi", ip: "192.168.1.20", snapcast: "0.31.0", airplayName: "RoomCast", buffer: 500,
                                  running: true, telemetry: true, telemetryNotice: false, uptime: 3 * 86400 + 4 * 3600,
                                  clients: [room("a", L("Salotto", "Living room"), "Raspberry Pi", 55), room("b", L("Cucina", "Kitchen"), "Raspberry Pi Zero", 38),
                                            room("c", L("Studio", "Office"), "Windows 11", 62), room("d", L("Camera", "Bedroom"), "Android 15", 30)],
                                  track: Track(title: "Sere d'agosto", artist: "Luna Parco", album: "Lungomare", cover: "demo"),
                                  groups: [Zone(name: L("Zona giorno", "Living area"), rooms: ["a", "b"]), Zone(name: L("Zona notte", "Bedrooms"), rooms: ["d"])])
        store.cover = UIGraphicsImageRenderer(size: CGSize(width: 300, height: 300)).image { context in
            UIColor(Color(0x6B3F5C)).setFill(); context.fill(CGRect(x: 0, y: 0, width: 300, height: 300))
            UIColor(Color(0xF5CE7A)).setFill(); UIBezierPath(ovalIn: CGRect(x: 95, y: 110, width: 110, height: 110)).fill()
            let hills = UIBezierPath()
            hills.move(to: CGPoint(x: 0, y: 240)); hills.addLine(to: CGPoint(x: 100, y: 160)); hills.addLine(to: CGPoint(x: 180, y: 220))
            hills.addLine(to: CGPoint(x: 230, y: 180)); hills.addLine(to: CGPoint(x: 300, y: 235)); hills.addLine(to: CGPoint(x: 300, y: 300)); hills.addLine(to: CGPoint(x: 0, y: 300))
            UIColor(Color(0x1D1430)).setFill(); hills.fill()
        }
    }
}
