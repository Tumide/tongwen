# 同文 release R8 规则（2026-11-21 安全加固）
# 原则：业务逻辑全在 WebView JS 内（R8 不触碰），原生层只是 Capacitor 桥接壳；
# 插件经反射按类名注册、JS 桥接走 @JavaScriptInterface，相关类一律禁止混淆/移除。

# Capacitor 框架与桥接（反射注册插件）
-keep class com.getcapacitor.** { *; }
# 应用壳（MainActivity 等）
-keep class com.tongwen.app.** { *; }
# Capacitor 官方插件（keyboard/filesystem，按类名反射注册）
-keep class com.capacitorjs.plugins.** { *; }
# 保险带：一切 Plugin 子类
-keep class * extends com.getcapacitor.Plugin { *; }
# Cordova 兼容层（当前无 cordova 插件，保留规则以防将来引入）
-keep class org.apache.cordova.** { *; }

# JS 桥接方法禁止移除/改名
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# WebView 事件回调（JNI 调用）
-keepclassmembers class * extends android.webkit.WebViewClient { *; }

# 崩溃堆栈可读（混淆后仍能对照行号）
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
