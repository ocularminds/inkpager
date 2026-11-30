import ExpoModulesCore

struct GenerateRecord: Record {
  @Field var task: String = ""
  @Field var system: String = ""
  @Field var prompt: String = ""
  @Field var schema: String = "{}"
  @Field var mode: String = "prefer_on_device"
  @Field var model: String = ""
}

/// Expo bridge: `InkAi.onDeviceAvailable()` and `InkAi.generate(req)` → {text, source, model}.
public class AiModule: Module {
  public func definition() -> ModuleDefinition {
    Name("InkAi")

    AsyncFunction("onDeviceAvailable") { () -> Bool in
      Hybrid.onDeviceAvailable()
    }

    AsyncFunction("generate") { (req: GenerateRecord) async throws -> [String: Any] in
      try await Hybrid.generate(.init(
        task: req.task, system: req.system, prompt: req.prompt, schema: req.schema, mode: req.mode, model: req.model))
    }
  }
}
