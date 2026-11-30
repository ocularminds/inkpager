package com.decionis.inkpager.eink

import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS bridge `InkEink`: e-ink detection and hardware page-key events. */
class EinkModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InkEink")
    Events("onPageKey")

    Function("isEink") {
      val id = "${Build.MANUFACTURER} ${Build.BRAND} ${Build.MODEL}".lowercase()
      EINK_VENDORS.any { id.contains(it) }
    }

    Function("setPageKeysEnabled") { enabled: Boolean -> EinkKeys.enabled = enabled }

    OnCreate { EinkKeys.listener = { direction -> sendEvent("onPageKey", mapOf("direction" to direction)) } }
    OnDestroy { EinkKeys.listener = null; EinkKeys.enabled = false }
  }

  companion object {
    private val EINK_VENDORS = listOf("onyx", "boox", "bigme", "hisense", "meebook", "likebook")
  }
}
