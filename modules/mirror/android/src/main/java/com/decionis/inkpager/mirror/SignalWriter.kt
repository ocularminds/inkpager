package com.decionis.inkpager.mirror

import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import java.util.Date

/**
 * Writes a mirrored notification as users/{uid}/signals/{auto} in the exact shape the JS app writes
 * (packages/core createSignal): ai.state=pending, no prefilter/result (Firestore rules), 7-day TTL.
 * Native Firestore persistence queues the write offline.
 */
object SignalWriter {
  private const val TTL_MS = 7L * 24 * 3600 * 1000

  fun write(m: Mirrored, appLabel: String, deviceId: String): Boolean {
    val uid = FirebaseAuth.getInstance().currentUser?.uid ?: return false
    val now = System.currentTimeMillis()
    val doc = hashMapOf<String, Any?>(
      "createdAt" to now, "updatedAt" to now, "rev" to 0, "deletedAt" to null,
      "source" to "mirror", "app" to appLabel, "sender" to m.sender, "title" to m.title.take(200), "text" to m.text,
      "threadKey" to m.threadKey, "device" to deviceId.ifEmpty { null }, "receivedAt" to now,
      "ai" to hashMapOf("state" to "pending", "task" to "triageSignal", "attempts" to 0, "leaseOwner" to null, "leaseUntil" to null),
      "expireAt" to Timestamp(Date(now + TTL_MS)),
    ).filterValues { it != null }
    FirebaseFirestore.getInstance().collection("users/$uid/signals").add(doc)
    return true
  }
}
