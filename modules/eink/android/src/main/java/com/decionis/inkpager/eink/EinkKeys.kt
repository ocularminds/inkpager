package com.decionis.inkpager.eink

import android.view.KeyEvent

/**
 * Called from MainActivity.dispatchKeyEvent (config plugin). Consumes volume/page keys only while JS has enabled
 * paging (a paged list is on screen), so volume works normally everywhere else.
 */
object EinkKeys {
  @Volatile var enabled = false
  @Volatile var listener: ((String) -> Unit)? = null

  fun handle(event: KeyEvent): Boolean {
    if (!enabled) return false
    val direction = when (event.keyCode) {
      KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_PAGE_DOWN, KeyEvent.KEYCODE_DPAD_RIGHT -> "next"
      KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_PAGE_UP, KeyEvent.KEYCODE_DPAD_LEFT -> "prev"
      else -> return false
    }
    if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) listener?.invoke(direction)
    return true
  }
}
