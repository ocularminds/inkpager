import FirebaseAILogic
import Foundation
import FoundationModels

/// Converts the contract JSON Schema (contracts/ai/*.json) into the two runtime schema types:
/// Apple Foundation Models guided generation and Firebase AI Logic `Schema` (ADR 0004).
/// Supported subset: object, string (+enum), integer (+min/max), boolean, array of strings.
enum Schemas {
  typealias JSON = [String: Any]

  static func parse(_ text: String) throws -> JSON {
    guard let data = text.data(using: .utf8),
          let json = try JSONSerialization.jsonObject(with: data) as? JSON else {
      throw AiError.badSchema("schema is not a JSON object")
    }
    return json
  }

  // MARK: Foundation Models (on-device)

  static func generation(_ root: JSON, name: String) throws -> GenerationSchema {
    try GenerationSchema(root: dynamic(root, name: name), dependencies: [])
  }

  private static func dynamic(_ s: JSON, name: String) throws -> DynamicGenerationSchema {
    let description = s["description"] as? String
    switch s["type"] as? String {
    case "object":
      let props = s["properties"] as? [String: JSON] ?? [:]
      let required = Set(s["required"] as? [String] ?? [])
      let properties = try props.keys.sorted().map { key in
        DynamicGenerationSchema.Property(
          name: key, description: hint(props[key]!), schema: try dynamic(props[key]!, name: "\(name)_\(key)"),
          isOptional: !required.contains(key))
      }
      return DynamicGenerationSchema(name: name, description: description, properties: properties)
    case "string":
      if let values = s["enum"] as? [String] {
        return DynamicGenerationSchema(name: name, description: description, anyOf: values)
      }
      return DynamicGenerationSchema(type: String.self)
    case "integer":
      if let lo = s["minimum"] as? Int, let hi = s["maximum"] as? Int {
        return DynamicGenerationSchema(type: Int.self, guides: [.range(lo...hi)])
      }
      return DynamicGenerationSchema(type: Int.self)
    case "boolean":
      return DynamicGenerationSchema(type: Bool.self)
    case "array":
      return DynamicGenerationSchema(arrayOf: try dynamic(s["items"] as? JSON ?? [:], name: "\(name)_item"))
    default:
      throw AiError.badSchema("unsupported type \(s["type"] ?? "nil") at \(name)")
    }
  }

  private static func hint(_ s: JSON) -> String? {
    let parts = [s["description"] as? String, (s["maxLength"] as? Int).map { "at most \($0) characters" }].compactMap { $0 }
    return parts.isEmpty ? nil : parts.joined(separator: "; ")
  }

  // MARK: Firebase AI Logic (cloud)

  static func firebase(_ s: JSON) throws -> Schema {
    let description = hint(s)
    switch s["type"] as? String {
    case "object":
      let props = s["properties"] as? [String: JSON] ?? [:]
      let required = Set(s["required"] as? [String] ?? [])
      return .object(
        properties: try props.mapValues { try firebase($0) },
        optionalProperties: props.keys.filter { !required.contains($0) }.sorted(),
        description: description)
    case "string":
      if let values = s["enum"] as? [String] { return .enumeration(values: values, description: description) }
      return .string(description: description)
    case "integer":
      return .integer(description: description, minimum: s["minimum"] as? Int, maximum: s["maximum"] as? Int)
    case "boolean":
      return .boolean(description: description)
    case "array":
      return .array(items: try firebase(s["items"] as? JSON ?? [:]), description: description)
    default:
      throw AiError.badSchema("unsupported type \(s["type"] ?? "nil")")
    }
  }
}

enum AiError: Error, LocalizedError {
  case badSchema(String)
  case onDeviceUnavailable
  var errorDescription: String? {
    switch self {
    case .badSchema(let m): return "schema: \(m)"
    case .onDeviceUnavailable: return "no on-device model available"
    }
  }
}
