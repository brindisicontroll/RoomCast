import Foundation
import Security

struct Room: Decodable, Identifiable, Equatable {
    let id: String
    var name: String
    var os: String?
    var connected: Bool
    var volume: Int
    var muted: Bool
    var latency: Int
}

struct Track: Decodable, Equatable {
    var title: String?
    var artist: String?
    var album: String?
    var cover: String?
}

struct Zone: Codable, Equatable, Hashable {
    var name: String
    var rooms: [String]
}

struct ServerState: Decodable {
    var roomcast: String?
    var host: String?
    var ip: String?
    var snapcast: String?
    var airplayName: String?
    var buffer: Int?
    var running: Bool
    var telemetry: Bool?
    var telemetryNotice: Bool?
    var uptime: Int?
    var clients: [Room]
    var track: Track?
    var groups: [Zone]?
}

enum ApiError: Error { case password, server(String) }

struct Api {
    let host: String
    let password: String

    static func valid(_ host: String) -> Bool {
        host.range(of: "^[A-Za-z0-9.\\-]{1,100}$", options: .regularExpression) != nil
    }

    private func request(_ path: String, timeout: TimeInterval = 8) throws -> URLRequest {
        guard Api.valid(host), let url = URL(string: "http://\(host):8780\(path)") else { throw ApiError.server("indirizzo") }
        var r = URLRequest(url: url)
        r.timeoutInterval = timeout
        r.cachePolicy = .reloadIgnoringLocalCacheData
        if !password.isEmpty { r.setValue(Data(password.utf8).base64EncodedString(), forHTTPHeaderField: "X-RoomCast-Password") }
        return r
    }

    private func send(_ r: URLRequest) async throws -> Data {
        let (data, response) = try await URLSession.shared.data(for: r)
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        if code == 401 { throw ApiError.password }
        if code != 200 {
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            throw ApiError.server(json?["error"] as? String ?? "HTTP \(code)")
        }
        return data
    }

    func state() async throws -> ServerState {
        try JSONDecoder().decode(ServerState.self, from: await send(request("/api/state")))
    }

    func cover() async throws -> Data { try await send(request("/api/cover")) }

    func act(_ action: String, id: String? = nil, value: Any? = nil) async throws {
        var body: [String: Any] = ["action": action]
        if let id { body["id"] = id }
        if let value { body["value"] = value }
        var r = try request("/api/action")
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.httpBody = try JSONSerialization.data(withJSONObject: body)
        _ = try await send(r)
    }

    /// (nome, serve la password) se all'indirizzo risponde RoomCast.
    static func hello(_ host: String) async -> (name: String, locked: Bool)? {
        guard var r = try? Api(host: host, password: "").request("/api/hello", timeout: 2) else { return nil }
        r.timeoutInterval = 2
        guard let (data, _) = try? await URLSession.shared.data(for: r),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              json["roomcast"] != nil else { return nil }
        return (json["host"] as? String ?? host, json["password"] as? Bool ?? false)
    }
}

/// La password del server sta nel portachiavi dell'iPhone, legata all'indirizzo.
enum Keychain {
    private static func query(_ host: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "RoomCast", kSecAttrAccount as String: host]
    }
    static func read(_ host: String) -> String {
        var q = query(host)
        q[kSecReturnData as String] = true
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return "" }
        return String(decoding: data, as: UTF8.self)
    }
    static func save(_ host: String, _ password: String) {
        SecItemDelete(query(host) as CFDictionary)
        guard !password.isEmpty else { return }
        var q = query(host)
        q[kSecValueData as String] = Data(password.utf8)
        SecItemAdd(q as CFDictionary, nil)
    }
}

enum Network {
    /// Indirizzi IPv4 privati di Wi-Fi e cavo.
    static func myAddresses() -> [String] {
        var list: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&list) == 0 else { return [] }
        defer { freeifaddrs(list) }
        var out: [String] = []
        var next = list
        while let entry = next?.pointee {
            next = entry.ifa_next
            guard let address = entry.ifa_addr, address.pointee.sa_family == UInt8(AF_INET),
                  String(cString: entry.ifa_name).hasPrefix("en") else { continue }
            var buffer = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(address, socklen_t(address.pointee.sa_len), &buffer, socklen_t(buffer.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            let ip = String(cString: buffer)
            let p = ip.split(separator: ".").compactMap { Int($0) }
            if p.count == 4 && (p[0] == 10 || (p[0] == 172 && (16...31).contains(p[1])) || (p[0] == 192 && p[1] == 168)) { out.append(ip) }
        }
        return Array(out.prefix(2))
    }

    static func subnet(_ ip: String) -> String? {
        let p = ip.split(separator: ".")
        return p.count == 4 && p.allSatisfy { Int($0) != nil } ? p.dropLast().joined(separator: ".") : nil
    }
}
