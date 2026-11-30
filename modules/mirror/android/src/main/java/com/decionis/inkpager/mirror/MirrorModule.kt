package com.decionis.inkpager.mirror

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS bridge `InkMirror`: notification-access status, settings shortcut, allow-list configuration. */
class MirrorModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext) { "no React context" }

  override fun definition() = ModuleDefinition {
    Name("InkMirror")

    Function("hasAccess") { NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName) }

    Function("openAccessSettings") {
      context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    Function("configure") { enabled: Boolean, allowlist: List<String>, deviceId: String ->
      val p = Prefs(context)
      p.enabled = enabled
      p.allowlist = allowlist.toSet()
      p.deviceId = deviceId
    }

    Function("getConfig") {
      val p = Prefs(context)
      mapOf(
        "enabled" to p.enabled,
        "allowlist" to p.allowlist.toList(),
        "seen" to p.seen.map { mapOf("pkg" to it.first, "label" to it.second) },
      )
    }
  }
}
