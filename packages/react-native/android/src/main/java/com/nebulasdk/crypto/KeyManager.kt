package com.nebulasdk.crypto

import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.util.Base64

import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.Signature
import java.security.spec.ECGenParameterSpec

class KeyManager {

    companion object {
        private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val KEY_ALGORITHM = "EC"
        private const val KEY_CURVE = "secp256r1"
        private const val SIGNATURE_ALGORITHM = "SHA256withECDSA"
        private const val ALIAS_PREFIX = "nebula_"
    }

    private val keyStore = KeyStore
        .getInstance(KEYSTORE_PROVIDER)
        .apply { load(null) }

    private fun getAlias(alias: String): String {
        require(alias.isNotBlank()) { "Key alias cannot be empty." }
        return "$ALIAS_PREFIX$alias"
    }

    private fun getPrivateKey(alias: String): PrivateKey {
        return keyStore.getKey(getAlias(alias), null) as? PrivateKey
            ?: throw IllegalStateException("Key does not exist.")
    }

    @Synchronized
    fun generateKey(alias: String): String {
        val keyAlias = getAlias(alias)

        if (keyStore.containsAlias(keyAlias)) {
            throw IllegalStateException("Key already exists.")
        }

        val generator = KeyPairGenerator.getInstance(
            KEY_ALGORITHM,
            KEYSTORE_PROVIDER
        )

        val spec = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_SIGN
        )
            .setAlgorithmParameterSpec(ECGenParameterSpec(KEY_CURVE))
            .setDigests(KeyProperties.DIGEST_SHA256)
            .setUserAuthenticationRequired(false)
            .build()

        generator.initialize(spec)

        val keyPair = generator.generateKeyPair()

        try {
            if (!isHardwareBacked(alias)) {
                throw IllegalStateException(
                    "Hardware-backed key storage is unavailable."
                )
            }

            return Base64.encodeToString(
                keyPair.public.encoded,
                Base64.NO_WRAP
            )
        } catch (error: Exception) {
            keyStore.deleteEntry(keyAlias)
            throw error
        }
    }

    @Synchronized
    fun getPublicKey(alias: String): String? {
        val certificate = keyStore.getCertificate(getAlias(alias))
            ?: return null

        return Base64.encodeToString(
            certificate.publicKey.encoded,
            Base64.NO_WRAP
        )
    }

    @Synchronized
    fun sign(alias: String, data: String): String {
        val privateKey = getPrivateKey(alias)

        val signature = Signature.getInstance(SIGNATURE_ALGORITHM)

        signature.initSign(privateKey)
        signature.update(data.toByteArray(Charsets.UTF_8))

        return Base64.encodeToString(
            signature.sign(),
            Base64.NO_WRAP
        )
    }

    @Synchronized
    fun deleteKey(alias: String): Boolean {
        val keyAlias = getAlias(alias)

        if (!keyStore.containsAlias(keyAlias)) {
            return false
        }

        keyStore.deleteEntry(keyAlias)

        return !keyStore.containsAlias(keyAlias)
    }

    @Synchronized
    fun hasKey(alias: String): Boolean {
        return keyStore.isKeyEntry(getAlias(alias))
    }

    @Synchronized
    
    fun isHardwareBacked(alias: String): Boolean {
        val privateKey = getPrivateKey(alias)

        val factory = KeyFactory.getInstance(
            privateKey.algorithm,
            KEYSTORE_PROVIDER
        )

        val info = factory.getKeySpec(
            privateKey,
            KeyInfo::class.java
        )

        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            info.securityLevel ==
                KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT ||
            info.securityLevel ==
                KeyProperties.SECURITY_LEVEL_STRONGBOX
        } else {
            @Suppress("DEPRECATION")
            info.isInsideSecureHardware
        }
    }
}