package com.decionis.inkpager.mirror

import android.content.Context

/** Mirror settings + the list of apps seen (package + label only, never content) for the allow-list picker. */
class Prefs(context: Context) {
  private val sp = context.getSharedPreferences("inkpager.mirror", Context.MODE_PRIVATE)

  var enabled: Boolean
    get() = sp.getBoolean("enabled", false)
    set(v) = sp.edit().putBoolean("enabled", v).apply()

  var allowlist: Set<String>
    get() = sp.getStringSet("allowlist", emptySet()) ?: emptySet()
    set(v) = sp.edit().putStringSet("allowlist", v).apply()

  var deviceId: String
    get() = sp.getString("deviceId", "") ?: ""
    set(v) = sp.edit().putString("deviceId", v).apply()

  /** "pkg|label" entries, most recent first, capped. */
  val seen: List<Pair<String, String>>
    get() = (sp.getString("seen", "") ?: "").split('\n').filter { it.contains('|') }.map { it.substringBefore('|') to it.substringAfter('|') }

  fun recordSeen(pkg: String, label: String) {
    val rest = seen.filter { it.first != pkg }.take(MAX_SEEN - 1)
    sp.edit().putString("seen", (listOf(pkg to label) + rest).joinToString("\n") { "${it.first}|${it.second}" }).apply()
  }

  companion object { const val MAX_SEEN = 50 }
}
