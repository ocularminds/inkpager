package com.decionis.inkpager.mirror

import android.content.pm.PackageManager
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** Forwards allow-listed notifications to InkPager. Runs without the JS app (system-bound service). */
class MirrorService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    val prefs = Prefs(applicationContext)
    val label = appLabel(sbn.packageName)
    if (sbn.packageName != packageName) prefs.recordSeen(sbn.packageName, label)
    if (!prefs.enabled || sbn.packageName !in prefs.allowlist) return
    val m = Extract.from(sbn, packageName) ?: return
    SignalWriter.write(m, label, prefs.deviceId)
  }

  private fun appLabel(pkg: String): String = try {
    packageManager.getApplicationLabel(packageManager.getApplicationInfo(pkg, 0)).toString()
  } catch (e: PackageManager.NameNotFoundException) {
    pkg
  }
}
