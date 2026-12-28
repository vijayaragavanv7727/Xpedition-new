package com.xpedition.app;

import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

/**
 * XPEDITION Main Android Activity
 *
 * Configures hardware-accelerated WebView settings for the 3D World (WebGL2),
 * Classroom audio/video playback, DOM storage, automatic stale-cache clearing on
 * app version upgrades, and strict HTTPS security (mixed content disabled;
 * WebView debugging disabled in release builds).
 */
public class MainActivity extends BridgeActivity {
    private static final String PREFS_NAME = "xpedition_android_shell";
    private static final String KEY_LAST_VERSION_CODE = "last_version_code";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        boolean isDebuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        WebView.setWebContentsDebuggingEnabled(isDebuggable);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setBuiltInZoomControls(false);
            settings.setDisplayZoomControls(false);

            // Clear stale WebView HTTP cache automatically whenever app version upgrades
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                long currentCode = info.getLongVersionCode();
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                long lastCode = prefs.getLong(KEY_LAST_VERSION_CODE, -1L);
                if (lastCode != currentCode) {
                    webView.clearCache(true);
                    prefs.edit().putLong(KEY_LAST_VERSION_CODE, currentCode).apply();
                }
            } catch (Exception ignored) {
                // Non-fatal
            }
        }
    }
}
