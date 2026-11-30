import SwiftUI
import WidgetKit

/// Same JSON the app writes (WidgetSnapshot in packages/core).
struct PagerSnapshot: Decodable {
  var ticker = "NO NEW MSGS"
  var urgent = false
  var stored = 0
  var agenda: [String] = []
  var tasksDue = 0

  static func load() -> PagerSnapshot {
    guard let json = UserDefaults(suiteName: "group.com.decionis.inkpager")?.string(forKey: "pager.snapshot"),
          let data = json.data(using: .utf8),
          let snap = try? JSONDecoder().decode(PagerSnapshot.self, from: data) else { return PagerSnapshot() }
    return snap
  }
}

struct PagerEntry: TimelineEntry {
  let date: Date
  let snapshot: PagerSnapshot
}

struct PagerProvider: TimelineProvider {
  func placeholder(in context: Context) -> PagerEntry { PagerEntry(date: .now, snapshot: PagerSnapshot()) }
  func getSnapshot(in context: Context, completion: @escaping (PagerEntry) -> Void) {
    completion(PagerEntry(date: .now, snapshot: .load()))
  }
  /// The app reloads timelines whenever pages change; no polling.
  func getTimeline(in context: Context, completion: @escaping (Timeline<PagerEntry>) -> Void) {
    completion(Timeline(entries: [PagerEntry(date: .now, snapshot: .load())], policy: .never))
  }
}

/// 1-bit pager face: monospace, black on white, ticker inverted for P5.
struct PagerView: View {
  let entry: PagerEntry
  var body: some View {
    let s = entry.snapshot
    VStack(alignment: .leading, spacing: 2) {
      Text("INKPAGER").bold()
      Text(s.ticker)
        .lineLimit(1)
        .padding(.vertical, 2)
        .frame(maxWidth: .infinity, alignment: .leading)
        .foregroundStyle(s.urgent ? .white : .black)
        .background(s.urgent ? Color.black : Color.white)
      ForEach(s.agenda.prefix(3), id: \.self) { Text($0).lineLimit(1) }
      Spacer(minLength: 0)
      Text("\(s.stored) stored · \(s.tasksDue) due")
    }
    .font(.system(size: 12, design: .monospaced))
    .foregroundStyle(.black)
    .containerBackground(.white, for: .widget)
  }
}

@main
struct PagerWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "PagerWidget", provider: PagerProvider()) { PagerView(entry: $0) }
      .configurationDisplayName("InkPager")
      .description("Current page and today's agenda.")
      .supportedFamilies([.systemMedium, .systemSmall, .accessoryRectangular])
  }
}
