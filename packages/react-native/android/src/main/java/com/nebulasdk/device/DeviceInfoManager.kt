package com.nebulasdk.device

import android.app.ActivityManager
import android.content.Context
import android.content.res.Configuration
import android.os.Build

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

class DeviceInfoManager(
    private val context: Context
) {

    fun getDeviceInfo(): WritableMap {
        val info = Arguments.createMap()

        val packageManager = context.packageManager

        @Suppress("DEPRECATION")
        val packageInfo = packageManager.getPackageInfo(
            context.packageName,
            0
        )

        val activityManager = context.getSystemService(
            Context.ACTIVITY_SERVICE
        ) as ActivityManager

        val memoryInfo = ActivityManager.MemoryInfo()

        activityManager.getMemoryInfo(memoryInfo)

        // Device information

        info.putString(
            "name",
            "${Build.MANUFACTURER} ${Build.MODEL}"
        )

        info.putString("platform", "android")
        info.putString("os", "Android")
        info.putString("osVersion", Build.VERSION.RELEASE)
        info.putString("manufacturer", Build.MANUFACTURER)
        info.putString("brand", Build.BRAND)
        info.putString("model", Build.MODEL)
        info.putString("device", Build.DEVICE)
        info.putString("hardware", Build.HARDWARE)
        info.putString("board", Build.BOARD)
        info.putString("product", Build.PRODUCT)

        // Operating system information

        info.putInt("apiLevel", Build.VERSION.SDK_INT)
        info.putString("securityPatch", Build.VERSION.SECURITY_PATCH)
        info.putString("buildId", Build.ID)
        info.putString("buildType", Build.TYPE)

        // Hardware information

        info.putString(
            "architecture",
            Build.SUPPORTED_ABIS.firstOrNull()
        )

        val abis = Arguments.createArray()

        Build.SUPPORTED_ABIS.forEach {
            abis.pushString(it)
        }

        info.putArray("supportedAbis", abis)

        info.putDouble(
            "totalMemory",
            memoryInfo.totalMem.toDouble()
        )

        info.putInt(
            "cpuCount",
            Runtime.getRuntime().availableProcessors()
        )

        // Application information

        info.putString("bundleId", context.packageName)
        info.putString("appVersion", packageInfo.versionName)

        val buildNumber = if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
        ) {
            packageInfo.longVersionCode.toString()
        } else {
            @Suppress("DEPRECATION")
            packageInfo.versionCode.toString()
        }

        info.putString("buildNumber", buildNumber)

        info.putString(
            "appName",
            context.applicationInfo
                .loadLabel(packageManager)
                .toString()
        )

        // Device classification

        info.putBoolean("isEmulator", isEmulator())

        info.putBoolean(
            "isTablet",
            context.resources.configuration
                .smallestScreenWidthDp >= 600
        )

        return info
    }

    private fun isEmulator(): Boolean {
        return Build.FINGERPRINT.startsWith("generic") ||
            Build.FINGERPRINT.startsWith("unknown") ||
            Build.MODEL.contains("google_sdk") ||
            Build.MODEL.contains("Emulator") ||
            Build.MODEL.contains("Android SDK built for") ||
            Build.MANUFACTURER.contains("Genymotion") ||
            Build.HARDWARE.contains("goldfish") ||
            Build.HARDWARE.contains("ranchu") ||
            Build.PRODUCT.contains("sdk_gphone") ||
            Build.PRODUCT == "sdk" ||
            Build.PRODUCT == "google_sdk"
    }
}