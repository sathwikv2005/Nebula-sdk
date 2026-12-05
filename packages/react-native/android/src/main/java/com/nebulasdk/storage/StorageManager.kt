package com.nebulasdk.storage

import android.content.Context

class StorageManager(context: Context) {

    companion object {
        private const val STORAGE_NAME = "nebula_storage"
    }

    private val storage = context.getSharedPreferences(
        STORAGE_NAME,
        Context.MODE_PRIVATE
    )

    fun setItem(key: String, value: String): Boolean {
        return storage.edit()
            .putString(key, value)
            .commit()
    }

    fun getItem(key: String): String? {
        return storage.getString(key, null)
    }

    fun removeItem(key: String): Boolean {
        return storage.edit()
            .remove(key)
            .commit()
    }

    fun hasItem(key: String): Boolean {
        return storage.contains(key)
    }
}