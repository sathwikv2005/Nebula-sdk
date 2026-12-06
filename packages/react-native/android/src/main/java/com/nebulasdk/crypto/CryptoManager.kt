package com.nebulasdk.crypto

import android.util.Base64
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.UUID

class CryptoManager {

    private val secureRandom = SecureRandom()

    fun randomInt(min: Double, max: Double): Double {
        require(isSafeInteger(min) && isSafeInteger(max)) {
            "Bounds must be safe integers."
        }

        require(max > min) {
            "Maximum must be greater than minimum."
        }

        val lower = min.toLong()
        val upper = max.toLong()
        val range = upper - lower

        require(range < (1L shl 48)) {
            "Range must be less than 2^48."
        }

        val space = 1L shl 53
        val limit = space - (space % range)

        var value: Long

        do {
            value = secureRandom.nextLong() ushr 11
        } while (value >= limit)

        return (lower + value % range).toDouble()
    }

    fun randomBytes(length: Double): String {
        require(
            isSafeInteger(length) &&
            length >= 0 &&
            length <= MAX_RANDOM_BYTES
        ) {
            "Invalid random byte length."
        }

        val bytes = ByteArray(length.toInt())

        secureRandom.nextBytes(bytes)

        return Base64.encodeToString(bytes, Base64.NO_WRAP)
    }

    fun randomUUID(): String {
        return UUID.randomUUID().toString()
    }

    fun sha256(data: String): String {
        val digest = MessageDigest
            .getInstance("SHA-256")
            .digest(data.toByteArray(Charsets.UTF_8))

        return digest.joinToString("") {
            "%02x".format(it.toInt() and 0xff)
        }
    }

    private fun isSafeInteger(value: Double): Boolean {
        return value.isFinite() &&
            value % 1.0 == 0.0 &&
            value >= -MAX_SAFE_INTEGER &&
            value <= MAX_SAFE_INTEGER
    }

    companion object {
        private const val MAX_SAFE_INTEGER = 9007199254740991.0
        private const val MAX_RANDOM_BYTES = 1048576.0
    }
}