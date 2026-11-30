package com.decionis.inkpager.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews

/** Home-screen pager: 1-bit, monospace; ticker line inverted for P5. Tap opens the app. */
class PagerWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { manager.updateAppWidget(it, render(context)) }
  }

  companion object {
    fun refresh(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, PagerWidget::class.java))
      ids.forEach { manager.updateAppWidget(it, render(context)) }
    }

    private fun render(context: Context): RemoteViews {
      val s = Snapshot.load(context)
      val v = RemoteViews(context.packageName, R.layout.widget)
      v.setTextViewText(R.id.ticker, s.ticker)
      v.setTextColor(R.id.ticker, if (s.urgent) Color.WHITE else Color.BLACK)
      v.setInt(R.id.ticker, "setBackgroundColor", if (s.urgent) Color.BLACK else Color.WHITE)
      val lines = listOf(R.id.agenda1, R.id.agenda2, R.id.agenda3)
      lines.forEachIndexed { i, id ->
        val text = s.agenda.getOrNull(i)
        v.setTextViewText(id, text ?: "")
        v.setViewVisibility(id, if (text == null) View.GONE else View.VISIBLE)
      }
      v.setTextViewText(R.id.footer, "${s.stored} stored · ${s.tasksDue} due")
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { launch ->
        v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
      }
      return v
    }
  }
}
