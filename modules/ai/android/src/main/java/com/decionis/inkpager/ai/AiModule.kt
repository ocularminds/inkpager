package com.decionis.inkpager.ai

import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class GenerateRecord : Record {
  @Field val task: String = ""
  @Field val system: String = ""
  @Field val prompt: String = ""
  @Field val schema: String = "" // unused on Android: compile-time schemas (Outputs.kt)
  @Field val mode: String = "prefer_on_device"
  @Field val model: String = ""
}

/** Expo bridge: `InkAi.onDeviceAvailable()` and `InkAi.generate(req)` → {text, source, model}. */
class AiModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InkAi")
    AsyncFunction("onDeviceAvailable") Coroutine { -> Hybrid.onDeviceAvailable() }
    AsyncFunction("generate") Coroutine { req: GenerateRecord ->
      Hybrid.generate(req.task, req.system, req.prompt, req.mode, req.model)
    }
  }
}
