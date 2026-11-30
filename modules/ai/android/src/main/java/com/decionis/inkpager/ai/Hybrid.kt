package com.decionis.inkpager.ai

import com.google.firebase.Firebase
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.ai
import com.google.firebase.ai.ondevice.FirebaseAIOnDevice
import com.google.firebase.ai.ondevice.OnDeviceModelStatus
import com.google.firebase.ai.type.GenerateObjectResponse
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.JsonSchema
import com.google.firebase.ai.type.content
import kotlinx.serialization.json.Json

/**
 * Firebase AI Logic hybrid inference on Android: Gemini Nano via AICore when available
 * (firebase-ai-ondevice), cloud Gemini (Agent Platform) otherwise. Structured output uses the
 * KSP-generated schemas of the contract classes in Outputs.kt (ADR 0004).
 */
object Hybrid {
  // Free-tier Gemini Developer API backend (ADR 0005); use agentPlatform() on paid Blaze.
  private val ai by lazy { Firebase.ai(backend = GenerativeBackend.googleAI()) }

  suspend fun onDeviceAvailable(): Boolean =
    runCatching { FirebaseAIOnDevice.checkStatus() == OnDeviceModelStatus.AVAILABLE }.getOrDefault(false)

  suspend fun generate(task: String, system: String, prompt: String, mode: String, model: String): Map<String, Any?> {
    val gm = ai.generativeModel(
      modelName = model,
      systemInstruction = content { text(system) },
      onDeviceConfig = OnDeviceConfig(mode = modeOf(mode)),
    )
    return when (task) {
      "parseCapture" -> encode(gm.generateObject(CaptureOutput.firebaseAISchema(), prompt), CaptureOutput.firebaseAISchema(), model)
      "triageSignal" -> encode(gm.generateObject(TriageOutput.firebaseAISchema(), prompt), TriageOutput.firebaseAISchema(), model)
      else -> throw IllegalArgumentException("unknown task $task")
    }
  }

  private fun <T : Any> encode(res: GenerateObjectResponse<T>, schema: JsonSchema<T>, model: String): Map<String, Any?> {
    val value = res.getObject() ?: throw IllegalStateException("model returned no object")
    val onDevice = res.response.inferenceSource == InferenceSource.ON_DEVICE
    return mapOf(
      "text" to Json.encodeToString(schema.getSerializer(), value),
      "source" to if (onDevice) "on_device" else "cloud",
      "model" to if (onDevice) "gemini-nano" else model,
    )
  }

  private fun modeOf(name: String): InferenceMode = when (name) {
    "only_on_device" -> InferenceMode.ONLY_ON_DEVICE
    "only_in_cloud" -> InferenceMode.ONLY_IN_CLOUD
    "prefer_in_cloud" -> InferenceMode.PREFER_IN_CLOUD
    else -> InferenceMode.PREFER_ON_DEVICE
  }
}
