import FirebaseAILogic
import Foundation
import FoundationModels

/// Firebase AI Logic hybrid inference on iOS (ADR 0004): Apple Foundation Models on-device when
/// available, Firebase AI Logic cloud Gemini (Agent Platform) otherwise. Mirrors the Android/web
/// InferenceMode semantics. Once Xcode 27 is adopted, the cloud path can use `geminiLanguageModel(name:)`.
enum Hybrid {
  struct Request {
    let task: String
    let system: String
    let prompt: String
    let schema: String
    let mode: String
    let model: String
  }

  static func onDeviceAvailable() -> Bool {
    if case .available = SystemLanguageModel.default.availability { return true }
    return false
  }

  static func generate(_ r: Request) async throws -> [String: Any] {
    let schema = try Schemas.parse(r.schema)
    switch r.mode {
    case "only_in_cloud":
      return try await cloud(r, schema)
    case "only_on_device":
      return try await local(r, schema)
    case "prefer_in_cloud":
      do { return try await cloud(r, schema) } catch { return try await local(r, schema) }
    default: // prefer_on_device: local model first; fall back to cloud if missing or it fails
      guard onDeviceAvailable() else { return try await cloud(r, schema) }
      do { return try await local(r, schema) } catch { return try await cloud(r, schema) }
    }
  }

  private static func local(_ r: Request, _ schema: Schemas.JSON) async throws -> [String: Any] {
    guard onDeviceAvailable() else { throw AiError.onDeviceUnavailable }
    let session = LanguageModelSession(model: .default, instructions: r.system)
    let response = try await session.respond(
      to: r.prompt, schema: try Schemas.generation(schema, name: r.task), includeSchemaInPrompt: true)
    return ["text": response.content.jsonString, "source": "on_device", "model": "apple-foundation-models"]
  }

  private static func cloud(_ r: Request, _ schema: Schemas.JSON) async throws -> [String: Any] {
    // Free-tier Gemini Developer API backend (ADR 0005); use .agentPlatform() on paid Blaze.
    let model = FirebaseAI.firebaseAI(backend: .googleAI()).generativeModel(
      modelName: r.model,
      generationConfig: GenerationConfig(
        responseMIMEType: "application/json", responseSchema: try Schemas.firebase(schema)),
      systemInstruction: ModelContent(role: "system", parts: r.system))
    let response = try await model.generateContent(r.prompt)
    return ["text": response.text ?? "", "source": "cloud", "model": r.model]
  }
}
