import CoreAudio
import SwiftUI

/// Il Mac che fa da cassa: avvia lo snapclient incluso nell'app.
/// Se l'uscita del Mac è AirPlay resta solo telecomando, altrimenti l'audio tornerebbe al server in un giro a vuoto.
@MainActor
final class Speaker: ObservableObject {
    @AppStorage("speaker") private var wanted = false       // spento finché non lo accendi tu
    @AppStorage("server") private var server = ""
    @Published private(set) var playing = false
    @Published private(set) var airplay = false
    @Published private(set) var failed = false

    /// Identificativo della stanza "questo Mac" sul server.
    let id: String
    private var process: Process?
    private var host = ""
    private var retryAt = Date.distantPast
    private var timer: Timer?

    var on: Bool {
        get { wanted }
        set { objectWillChange.send(); wanted = newValue; failed = false; retryAt = .distantPast; update() }
    }

    init() {
        let saved = UserDefaults.standard.string(forKey: "speakerId")
        id = saved ?? "roomcast-mac-" + UUID().uuidString.prefix(8).lowercased()
        UserDefaults.standard.set(id, forKey: "speakerId")
        timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.update() }
        }
        NotificationCenter.default.addObserver(forName: NSApplication.willTerminateNotification, object: nil, queue: .main) { [weak self] _ in
            MainActor.assumeIsolated { self?.stop() }
        }
    }

    func update() {
        airplay = Speaker.outputIsAirPlay()
        let want = wanted && !airplay && Api.valid(server) && Demo.screen == nil
        if !want || host != server { stop() }
        if want && process == nil && Date() >= retryAt { start() }
    }

    private func start() {
        guard let binary = Bundle.main.url(forAuxiliaryExecutable: "snapclient") else { failed = true; return }
        let p = Process()
        p.executableURL = binary
        // il volume si regola solo nel flusso: quello del Mac non viene mai toccato
        p.arguments = ["--logsink", "null", "--mixer", "software", "--hostID", id, "tcp://\(server):1704"]
        p.standardOutput = FileHandle.nullDevice
        p.standardError = FileHandle.nullDevice
        p.terminationHandler = { [weak self] ended in
            Task { @MainActor in
                guard let self, self.process === ended else { return }
                self.process = nil
                self.playing = false
                self.failed = true
                self.retryAt = Date().addingTimeInterval(5)
            }
        }
        do {
            try p.run()
            process = p
            host = server
            playing = true
        } catch {
            failed = true
            retryAt = Date().addingTimeInterval(5)
        }
    }

    func stop() {
        let p = process
        process = nil
        p?.terminate()
        if playing { playing = false }
    }

    static func outputIsAirPlay() -> Bool {
        var device = AudioDeviceID(0)
        var size = UInt32(MemoryLayout<AudioDeviceID>.size)
        var address = AudioObjectPropertyAddress(mSelector: kAudioHardwarePropertyDefaultOutputDevice,
                                                 mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
        guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &size, &device) == noErr else { return false }
        var transport = UInt32(0)
        size = UInt32(MemoryLayout<UInt32>.size)
        address.mSelector = kAudioDevicePropertyTransportType
        guard AudioObjectGetPropertyData(device, &address, 0, nil, &size, &transport) == noErr else { return false }
        return transport == kAudioDeviceTransportTypeAirPlay
    }
}
