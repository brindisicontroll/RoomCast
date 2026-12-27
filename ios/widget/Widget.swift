import ActivityKit
import SwiftUI
import WidgetKit

@main
struct RoomCastWidgets: WidgetBundle {
    var body: some Widget { RoomCastLive() }
}

struct RoomCastLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RoomCastAttributes.self) { context in
            LiveCard(state: context.state, stale: context.isStale)
                .activityBackgroundTint(Color(0x14161C))
                .activitySystemActionForegroundColor(Color.text)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text("\(context.state.volume)%").font(.system(size: 26, weight: .heavy).monospacedDigit())
                        Text(context.state.target?.name ?? L("Tutte", "All")).font(.caption2).foregroundStyle(Color.muted).lineLimit(1)
                    }
                    .padding(.leading, 4)
                }
                DynamicIslandExpandedRegion(.trailing) { LiveControls(state: context.state) }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 7) {
                        LiveBar(volume: context.state.volume, muted: context.state.muted)
                        LiveRooms(state: context.state)
                    }
                }
            } compactLeading: {
                MiniLogo()
            } compactTrailing: {
                Text("\(context.state.volume)%").font(.caption.monospacedDigit().bold()).foregroundStyle(Color.accent)
            } minimal: {
                MiniLogo()
            }
            .keylineTint(Color.accent)
        }
    }
}
