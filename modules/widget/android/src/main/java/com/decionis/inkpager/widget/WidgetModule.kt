package com.decionis.inkpager.widget

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS bridge `InkWidget`: store the snapshot and redraw every placed widget. */
class WidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("InkWidget")
    Function("update") { json: String ->
      val context = requireNotNull(appContext.reactContext)
      Snapshot.save(context, json)
      PagerWidget.refresh(context)
    }
  }
}
