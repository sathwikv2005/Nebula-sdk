package com.nebulasdk

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.nebulasdk.crypto.KeyManager
import com.nebulasdk.crypto.CryptoManager
import com.nebulasdk.storage.StorageManager
import com.nebulasdk.device.DeviceInfoManager

import java.util.concurrent.Executors

class NebulaModule(reactContext: ReactApplicationContext) :
    NativeNebulaSpec(reactContext) {

    private val keyManager by lazy { KeyManager() }

    private val storageManager by lazy {
        StorageManager(reactContext)
    }

    private val cryptoManager by lazy { CryptoManager() }

    private val deviceInfoManager by lazy {  DeviceInfoManager(reactContext) }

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

    override fun randomInt(min: Double, max: Double, promise: Promise) {
        execute(promise, "RANDOM_INT_GENERATION_FAILED") {
            cryptoManager.randomInt(min, max)
        }
    }

    override fun randomBytes(length: Double, promise: Promise) {
        execute(promise, "RANDOM_BYTES_GENERATION_FAILED") {
            cryptoManager.randomBytes(length)
        }
    }

    override fun randomUUID(promise: Promise) {
        execute(promise, "UUID_GENERATION_FAILED") {
            cryptoManager.randomUUID()
        }
    }

    override fun sha256(data: String, promise: Promise) {
        execute(promise, "HASH_GENERATION_FAILED") {
            cryptoManager.sha256(data)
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

    // Device information

    override fun getDeviceInfo(promise: Promise) {
        execute(promise, "DEVICE_INFO_RETRIEVAL_FAILED") {
            deviceInfoManager.getDeviceInfo()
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