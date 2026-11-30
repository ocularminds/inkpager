import ExpoModulesCore
import WidgetKit

/// JS bridge `InkWidget`: stores the snapshot in the shared App Group and reloads WidgetKit timelines.
/// The widget extension (apps/pager/targets/widget) reads the same key.
public class WidgetModule: Module {
  static let group = "group.com.decionis.inkpager"
  static let key = "pager.snapshot"

  public func definition() -> ModuleDefinition {
    Name("InkWidget")
    Function("update") { (json: String) in
      UserDefaults(suiteName: Self.group)?.set(json, forKey: Self.key)
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
}
