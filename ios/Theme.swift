import SwiftUI
#if os(macOS)
import AppKit
typealias PlatformImage = NSImage
extension Image { init(platform image: PlatformImage) { self.init(nsImage: image) } }
#else
typealias PlatformImage = UIImage
extension Image { init(platform image: PlatformImage) { self.init(uiImage: image) } }
#endif

enum Device {
    static func copy(_ text: String) {
        #if os(macOS)
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(text, forType: .string)
        #else
        UIPasteboard.general.string = text
        #endif
    }
    #if os(macOS)
    static let name = "Mac"
    static let system = "macOS " + ProcessInfo.processInfo.operatingSystemVersionString
    #else
    static let name = "iPhone"
    static var system: String { "iOS " + UIDevice.current.systemVersion }
    #endif
}

extension View {
    /// Tastiera numerica su iPhone; sul Mac non serve.
    @ViewBuilder func addressKeyboard() -> some View {
        #if os(iOS)
        keyboardType(.numbersAndPunctuation)
        #else
        self
        #endif
    }
}

// stessi colori dell'app Windows e del sito
extension Color {
    init(_ hex: UInt32) {
        self.init(red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
    }
    static let bg = Color(0x0F1115), rail = Color(0x0B0D10), card = Color(0x181B21), raised = Color(0x22262E)
    static let line = Color(0x2C313B), text = Color(0xECEEF2), muted = Color(0x98A1B0), accent = Color(0xE0AC4C)
    static let ok = Color(0x5DBF93), bad = Color(0xF07575), track = Color(0x353B46)
}

let italian = Locale.preferredLanguages.first?.hasPrefix("it") == true
func L(_ it: String, _ en: String) -> String { italian ? it : en }

struct Card<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 10) { content }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(18)
            .background(Color.card, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

struct Pill: ButtonStyle {
    var primary = false
    var tint = Color.text
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(primary ? Color(0x1B1405) : tint)
            .padding(.horizontal, 16).padding(.vertical, 11)
            .background(primary ? Color.accent : Color.raised, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

struct Field: ViewModifier {
    func body(content: Content) -> some View {
        content.padding(12)
            .background(Color.bg, in: RoundedRectangle(cornerRadius: 10))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.line))
            .autocorrectionDisabled()
            #if os(iOS)
            .textInputAutocapitalization(.never)
            #else
            .textFieldStyle(.plain)
            #endif
    }
}
extension View { func field() -> some View { modifier(Field()) } }

/// Il logo di EasySolutions, piccolo.
struct PartnerLogo: View {
    var body: some View {
        if let image = PlatformImage(named: "easysolutions") {
            Image(platform: image).resizable().frame(width: 22, height: 22).clipShape(RoundedRectangle(cornerRadius: 6)).accessibilityHidden(true)
        }
    }
}

/// Le tre barre del logo.
struct Logo: View {
    var scale: CGFloat = 1
    var body: some View {
        HStack(alignment: .center, spacing: 5 * scale) {
            ForEach(Array([13, 22, 10].enumerated()), id: \.offset) { _, h in
                Capsule().fill(Color.accent).frame(width: 4 * scale, height: CGFloat(h) * scale)
            }
        }
        .accessibilityHidden(true)
    }
}

/// Cursore che agisce mentre trascini. Parte solo con un trascinamento orizzontale:
/// un tocco o uno scorrimento della pagina non cambiano mai il volume.
struct LiveSlider: View {
    let value: Double
    var range: ClosedRange<Double> = 0...100
    let label: String
    var onChange: (Double) -> Void
    var onEnd: () -> Void = {}
    @State private var start: Double?

    var body: some View {
        GeometryReader { geo in
            let knob: CGFloat = 24
            let width = max(geo.size.width - knob, 1)
            let span = range.upperBound - range.lowerBound
            let x = CGFloat((value - range.lowerBound) / span) * width
            ZStack(alignment: .leading) {
                Capsule().fill(Color.track).frame(height: 4)
                Capsule().fill(Color.accent).frame(width: x + knob / 2, height: 4)
                Circle().fill(Color.text).frame(width: knob, height: knob).offset(x: x)
            }
            .frame(maxHeight: .infinity)
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: Device.name == "Mac" ? 1 : 8)
                .onChanged { drag in
                    if start == nil {
                        guard abs(drag.translation.width) > abs(drag.translation.height) else { return }
                        start = value
                    }
                    let moved = Double(drag.translation.width / width) * span
                    onChange(min(max((start ?? value) + moved, range.lowerBound), range.upperBound).rounded())
                }
                .onEnded { _ in
                    if start != nil { onEnd() }
                    start = nil
                })
        }
        .frame(height: 34)
        .accessibilityElement()
        .accessibilityLabel(label)
        .accessibilityValue("\(Int(value))")
        .accessibilityAdjustableAction { direction in
            let step = direction == .increment ? 5.0 : -5.0
            onChange(min(max(value + step, range.lowerBound), range.upperBound))
            onEnd()
        }
    }
}
