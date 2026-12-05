package com.nebulasdk

import com.facebook.react.bridge.ReactApplicationContext

class NebulaModule(reactContext: ReactApplicationContext) :
  NativeNebulaSpec(reactContext) {

  override fun multiply(a: Double, b: Double): Double {
    return a * b
  }

  companion object {
    const val NAME = NativeNebulaSpec.NAME
  }
}