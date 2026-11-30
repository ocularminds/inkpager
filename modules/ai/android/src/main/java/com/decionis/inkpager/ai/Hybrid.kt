package com.decionis.inkpager.ai

import com.google.firebase.Firebase
import com.google.firebase.ai.InferenceMode
import com.google.firebase.ai.InferenceSource
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.OnDeviceConfig
import com.google.firebase.ai.OnDeviceModelStatus
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.GenerateObjectResponse
import com.google.firebase.ai.type.GenerativeBackend
import com.google.firebase.ai.type.JsonSchema
import com.google.firebase.ai.type.PublicPreviewAPI
import com.google.firebase.ai.type.content
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.launch
import kotlinx.serialization.json.Json
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Firebase AI Logic hybrid inference on Android: Gemini Nano via AICore when available
 * (firebase-ai-ondevice), cloud Gemini otherwise. Structured output uses the
 * KSP-generated schemas of the contract classes in Outputs.kt (ADR 0004).
 */
// Hybrid inference (OnDeviceConfig, generateObject) is a Firebase AI Logic public preview.
@OptIn(PublicPreviewAPI::class)
object Hybrid {
  // Gemini Developer API backend on the paid tier (ADR 0005).
  private val ai by lazy { Firebase.ai(backend = GenerativeBackend.googleAI()) }

  private val background = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val downloading = AtomicBoolean(false)

  /**
   * True when Gemini Nano is ready. If AICore can fetch it, start the download in the background so this
   * device becomes an on-device worker without user action; it reports available on a later check.
   */
  suspend fun onDeviceAvailable(): Boolean = runCatching {
    // Null when firebase-ai-ondevice isn't linked: cloud only.
    val ext = model(STATUS_MODEL, null, "prefer_on_device").onDeviceExtension ?: return false
    when (ext.checkStatus()) {
      OnDeviceModelStatus.AVAILABLE -> true
      OnDeviceModelStatus.DOWNLOADABLE -> {
        if (downloading.compareAndSet(false, true)) {
          background.launch { runCatching { ext.download().collect() }; downloading.set(false) }
        }
        false
      }
      else -> false
    }
  }.getOrDefault(false)

  suspend fun generate(task: String, system: String, prompt: String, mode: String, model: String): Map<String, Any?> {
    val gm = model(model, system, mode)
    return when (task) {
      "parseCapture" -> encode(gm.generateObject(CaptureOutput.firebaseAISchema(), prompt), CaptureOutput.firebaseAISchema(), model)
      "triageSignal" -> encode(gm.generateObject(TriageOutput.firebaseAISchema(), prompt), TriageOutput.firebaseAISchema(), model)
      else -> throw IllegalArgumentException("unknown task $task")
    }
  }

  private fun model(name: String, system: String?, mode: String): GenerativeModel = ai.generativeModel(
    modelName = name,
    systemInstruction = system?.let { content { text(it) } },
    onDeviceConfig = OnDeviceConfig(mode = modeOf(mode)),
  )

  private fun <T : Any> encode(res: GenerateObjectResponse<T>, schema: JsonSchema<T>, model: String): Map<String, Any?> {
    val value = res.getObject() ?: throw IllegalStateException("model returned no object")
    val onDevice = res.response.inferenceSource == InferenceSource.ON_DEVICE
    return mapOf(
      "text" to Json.encodeToString(schema.getSerializer(), value),
      "source" to if (onDevice) "on_device" else "cloud",
      "model" to if (onDevice) "gemini-nano" else model,
    )
  }

  /** Only the on-device extension is used for status checks; the cloud model name doesn't matter. */
  private const val STATUS_MODEL = "gemini-3.5-flash-lite"

  private fun modeOf(name: String): InferenceMode = when (name) {
    "only_on_device" -> InferenceMode.ONLY_ON_DEVICE
    "only_in_cloud" -> InferenceMode.ONLY_IN_CLOUD
    "prefer_in_cloud" -> InferenceMode.PREFER_IN_CLOUD
    else -> InferenceMode.PREFER_ON_DEVICE
  }
}
