package com.decionis.inkpager.mirror

import android.app.Notification
import android.service.notification.StatusBarNotification

/** What we forward from one notification (text capped; ongoing/summary/own notifications are skipped). */
data class Mirrored(val pkg: String, val title: String, val text: String, val sender: String?, val threadKey: String)

object Extract {
  private const val MAX_TEXT = 500

  fun from(sbn: StatusBarNotification, ownPackage: String): Mirrored? {
    val n = sbn.notification ?: return null
    if (sbn.packageName == ownPackage) return null
    if (n.flags and Notification.FLAG_ONGOING_EVENT != 0) return null
    if (n.flags and Notification.FLAG_GROUP_SUMMARY != 0) return null
    if (n.category == Notification.CATEGORY_PROGRESS || n.category == Notification.CATEGORY_TRANSPORT) return null
    val x = n.extras ?: return null
    val title = x.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
    val text = (x.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: x.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.trim().orEmpty()
    if (title.isEmpty() && text.isEmpty()) return null
    val conversation = x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)?.toString()
    val sender = conversation?.let { title } // messaging style: title is the latest sender
    val thread = n.shortcutId ?: conversation ?: title.ifEmpty { sbn.key }
    return Mirrored(sbn.packageName, title.ifEmpty { text.take(60) }, text.take(MAX_TEXT), sender ?: title.ifEmpty { null }, "${sbn.packageName}:$thread")
  }
}
