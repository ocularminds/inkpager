package com.decionis.inkpager.widget

import android.content.Context
import org.json.JSONObject

/** Widget snapshot (JSON written by the app; shape = WidgetSnapshot in packages/core). */
data class Snapshot(val ticker: String, val urgent: Boolean, val stored: Int, val agenda: List<String>, val tasksDue: Int) {
  companion object {
    private const val PREFS = "inkpager.widget"
    private const val KEY = "snapshot"

    fun save(context: Context, json: String) =
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()

    fun load(context: Context): Snapshot {
      val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
        ?: return Snapshot("NO NEW MSGS", false, 0, emptyList(), 0)
      return try {
        val o = JSONObject(raw)
        val agenda = o.optJSONArray("agenda")
        Snapshot(
          ticker = o.optString("ticker", "NO NEW MSGS"),
          urgent = o.optBoolean("urgent", false),
          stored = o.optInt("stored", 0),
          agenda = (0 until (agenda?.length() ?: 0)).map { agenda!!.getString(it) },
          tasksDue = o.optInt("tasksDue", 0),
        )
      } catch (e: Exception) {
        Snapshot("NO NEW MSGS", false, 0, emptyList(), 0)
      }
    }
  }
}
