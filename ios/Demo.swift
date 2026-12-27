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
        store.cover = artwork()
    }

    private static func artwork() -> PlatformImage {
        // coordinate con l'origine in alto a sinistra
        let draw = { (context: CGContext) in
            context.setFillColor(CGColor(red: 0.42, green: 0.25, blue: 0.36, alpha: 1)); context.fill(CGRect(x: 0, y: 0, width: 300, height: 300))
            context.setFillColor(CGColor(red: 0.96, green: 0.81, blue: 0.48, alpha: 1)); context.fillEllipse(in: CGRect(x: 95, y: 110, width: 110, height: 110))
            context.setFillColor(CGColor(red: 0.11, green: 0.08, blue: 0.19, alpha: 1))
            context.addLines(between: [CGPoint(x: 0, y: 240), CGPoint(x: 100, y: 160), CGPoint(x: 180, y: 220), CGPoint(x: 230, y: 180),
                                       CGPoint(x: 300, y: 235), CGPoint(x: 300, y: 300), CGPoint(x: 0, y: 300)])
            context.fillPath()
        }
        #if os(macOS)
        return NSImage(size: NSSize(width: 300, height: 300), flipped: true) { _ in
            if let context = NSGraphicsContext.current?.cgContext { draw(context) }
            return true
        }
        #else
        return UIGraphicsImageRenderer(size: CGSize(width: 300, height: 300)).image { draw($0.cgContext) }
        #endif
    }
}
