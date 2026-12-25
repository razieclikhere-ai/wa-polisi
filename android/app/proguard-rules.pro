# Keep WebView JavascriptInterface methods so R8/ProGuard never strips native Android voice bridge in Release builds
-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.wapolisi.app.MainActivity$AndroidVoiceBridge {
    *;
}
-keepclassmembers class com.wapolisi.app.MainActivity$AndroidVoiceBridge {
    public *;
}
