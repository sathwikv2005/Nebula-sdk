package com.nebulasdk

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.nebulasdk.crypto.KeyManager
import com.nebulasdk.storage.StorageManager

import java.util.concurrent.Executors

class NebulaModule(reactContext: ReactApplicationContext) :
    NativeNebulaSpec(reactContext) {

    private val keyManager by lazy { KeyManager() }

    private val storageManager by lazy {
        StorageManager(reactContext)
    }

    private val executor = Executors.newSingleThreadExecutor()

    private fun execute(
        promise: Promise,
        errorCode: String,
        operation: () -> Any?
    ) {
        try {
            executor.execute {
                try {
                    promise.resolve(operation())
                } catch (error: Exception) {
                    promise.reject(errorCode, error)
                }
            }
        } catch (error: Exception) {
            promise.reject(errorCode, error)
        }
    }

    // Cryptographic operations

    override fun generateKey(alias: String, promise: Promise) {
        execute(promise, "KEY_GENERATION_FAILED") {
            keyManager.generateKey(alias)
        }
    }

    override fun getPublicKey(alias: String, promise: Promise) {
        execute(promise, "PUBLIC_KEY_RETRIEVAL_FAILED") {
            keyManager.getPublicKey(alias)
        }
    }

    override fun sign(alias: String, data: String, promise: Promise) {
        execute(promise, "SIGNING_FAILED") {
            keyManager.sign(alias, data)
        }
    }

    override fun deleteKey(alias: String, promise: Promise) {
        execute(promise, "KEY_DELETION_FAILED") {
            keyManager.deleteKey(alias)
        }
    }

    override fun hasKey(alias: String, promise: Promise) {
        execute(promise, "KEY_LOOKUP_FAILED") {
            keyManager.hasKey(alias)
        }
    }

    override fun isHardwareBacked(alias: String, promise: Promise) {
        execute(promise, "KEY_INSPECTION_FAILED") {
            keyManager.isHardwareBacked(alias)
        }
    }

    // Storage operations

    override fun setItem(
        key: String,
        value: String,
        promise: Promise
    ) {
        execute(promise, "STORAGE_WRITE_FAILED") {
            if (!storageManager.setItem(key, value)) {
                throw IllegalStateException(
                    "Failed to write storage item."
                )
            }

            null
        }
    }

    override fun getItem(key: String, promise: Promise) {
        execute(promise, "STORAGE_READ_FAILED") {
            storageManager.getItem(key)
        }
    }

    override fun removeItem(key: String, promise: Promise) {
        execute(promise, "STORAGE_REMOVAL_FAILED") {
            if (!storageManager.removeItem(key)) {
                throw IllegalStateException(
                    "Failed to remove storage item."
                )
            }

            null
        }
    }

    override fun hasItem(key: String, promise: Promise) {
        execute(promise, "STORAGE_LOOKUP_FAILED") {
            storageManager.hasItem(key)
        }
    }

    override fun invalidate() {
        executor.shutdown()
        super.invalidate()
    }

    companion object {
        const val NAME = NativeNebulaSpec.NAME
    }
}