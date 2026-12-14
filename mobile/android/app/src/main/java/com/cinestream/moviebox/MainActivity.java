package com.cinestream.moviebox;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {
    private static final int APP_BAR_COLOR = Color.parseColor("#0B0D12");
    private boolean isFullscreenMode = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OtaUpdatePlugin.class);
        registerPlugin(NativeVideoPlayerPlugin.class);
        registerPlugin(NativeDownloaderPlugin.class);
        super.onCreate(savedInstanceState);
        KodaFirebaseMessagingService.ensureNotificationChannel(this);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(APP_BAR_COLOR);
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                if (isFullscreenMode) {
                    v.setPadding(0, 0, 0, 0);
                } else {
                    Insets bars = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                }
                return WindowInsetsCompat.CONSUMED;
            });
        }

        applyNormalSystemBars();

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new FullscreenBridge(), "AndroidFullscreen");
            getBridge().setWebViewClient(new StreamInterceptWebViewClient(getBridge()));
        }

        OtaUpdatePlugin.promotePendingApkInstallIfCompleted(this);
        SharedPreferences prefs = getSharedPreferences(OtaUpdatePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        String otaPath = prefs.getString(OtaUpdatePlugin.KEY_BUNDLE_PATH, "");
        if (otaPath != null && !otaPath.isEmpty()) {
            long currentVersionCode = OtaUpdatePlugin.getPackageVersionCode(this);
            long currentLastUpdateTime = OtaUpdatePlugin.getPackageLastUpdateTime(this);
            long otaHostCode = prefs.getLong(OtaUpdatePlugin.KEY_OTA_HOST_APK_VERSION_CODE, -1L);
            long otaHostTime = prefs.getLong(OtaUpdatePlugin.KEY_OTA_HOST_APK_UPDATE_TIME, -1L);
            boolean isStaleOta = (otaHostCode <= 0L)
                || (currentVersionCode > otaHostCode)
                || (otaHostTime > 0L && currentLastUpdateTime > otaHostTime);
            File indexFile = new File(otaPath, "index.html");
            if (isStaleOta || !indexFile.exists()) {
                prefs.edit()
                    .remove(OtaUpdatePlugin.KEY_BUNDLE_PATH)
                    .remove(OtaUpdatePlugin.KEY_BUNDLE_VERSION)
                    .remove(OtaUpdatePlugin.KEY_OTA_PUBLISHED_AT)
                    .remove(OtaUpdatePlugin.KEY_OTA_HOST_APK_VERSION_CODE)
                    .remove(OtaUpdatePlugin.KEY_OTA_HOST_APK_UPDATE_TIME)
                    .commit();
            } else {
                getBridge().setServerBasePath(otaPath);
            }
        }

        handleKodaNotificationIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleKodaNotificationIntent(intent);
    }

    private void handleKodaNotificationIntent(Intent intent) {
        if (intent == null) return;
        boolean hasCustom = intent.hasExtra("koda_push_actionType");
        boolean hasRawFcm = intent.hasExtra("actionType");
        if (!hasCustom && !hasRawFcm) return;
        try {
            org.json.JSONObject obj = new org.json.JSONObject();
            String id = intent.getStringExtra("koda_push_id");
            if (id == null) id = intent.getStringExtra("pushId");
            String title = intent.getStringExtra("koda_push_title");
            if (title == null) title = intent.getStringExtra("title");
            String body = intent.getStringExtra("koda_push_body");
            if (body == null) body = intent.getStringExtra("body");
            String imageUrl = intent.getStringExtra("koda_push_imageUrl");
            if (imageUrl == null) imageUrl = intent.getStringExtra("imageUrl");
            String actionType = intent.getStringExtra("koda_push_actionType");
            if (actionType == null) actionType = intent.getStringExtra("actionType");
            String targetMediaId = intent.getStringExtra("koda_push_targetMediaId");
            if (targetMediaId == null) targetMediaId = intent.getStringExtra("targetMediaId");
            String targetTab = intent.getStringExtra("koda_push_targetTab");
            if (targetTab == null) targetTab = intent.getStringExtra("targetTab");
            String targetUrl = intent.getStringExtra("koda_push_targetUrl");
            if (targetUrl == null) targetUrl = intent.getStringExtra("targetUrl");

            obj.put("id", id);
            obj.put("title", title);
            obj.put("body", body);
            obj.put("imageUrl", imageUrl);
            obj.put("actionType", actionType);
            obj.put("targetMediaId", targetMediaId);
            obj.put("targetTab", targetTab);
            obj.put("targetUrl", targetUrl);
            intent.removeExtra("koda_push_actionType");
            intent.removeExtra("actionType");

            final String jsonStr = org.json.JSONObject.quote(obj.toString());
            final String js = "(function(){ var p = JSON.parse(" + jsonStr + "); window.__kodaPendingNotificationTap = p; if (typeof window.__kodaOnNativeNotificationTap === 'function') { window.__kodaPendingNotificationTap = null; window.__kodaOnNativeNotificationTap(p); } })();";
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().postDelayed(() -> {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(js, null);
                    }
                }, 400);
            }
        } catch (Throwable ignored) {}
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "(function(){ return typeof window.__kodaHandleBack === 'function' ? Boolean(window.__kodaHandleBack()) : false; })()",
                value -> {
                    if (!"true".equals(value)) {
                        runOnUiThread(() -> moveTaskToBack(true));
                    }
                }
            );
            return;
        }
        super.onBackPressed();
    }

    private void applyNormalSystemBars() {
        isFullscreenMode = false;
        Window window = getWindow();
        window.setStatusBarColor(APP_BAR_COLOR);
        window.setNavigationBarColor(APP_BAR_COLOR);
        WindowCompat.setDecorFitsSystemWindows(window, true);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
            controller.show(WindowInsetsCompat.Type.systemBars());
        }
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    private class FullscreenBridge {
        @JavascriptInterface
        public void enterFullscreen() {
            runOnUiThread(() -> {
                isFullscreenMode = true;
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                Window window = getWindow();
                WindowCompat.setDecorFitsSystemWindows(window, false);
                WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
                if (controller != null) {
                    controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    controller.hide(WindowInsetsCompat.Type.systemBars());
                }
                View contentView = findViewById(android.R.id.content);
                if (contentView != null) {
                    contentView.setPadding(0, 0, 0, 0);
                }
            });
        }

        @JavascriptInterface
        public void exitFullscreen() {
            runOnUiThread(() -> {
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
                applyNormalSystemBars();
            });
        }
    }

    private static class StreamInterceptWebViewClient extends BridgeWebViewClient {
        StreamInterceptWebViewClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String url = request != null && request.getUrl() != null ? request.getUrl().toString() : "";
            NativeVideoPlayerPlugin.StreamRule rule = NativeVideoPlayerPlugin.getRuleForUrl(url);
            if (rule == null) {
                return super.shouldInterceptRequest(view, request);
            }

            if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
                Map<String, String> corsHeaders = new HashMap<>();
                corsHeaders.put("Access-Control-Allow-Origin", "*");
                corsHeaders.put("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
                corsHeaders.put("Access-Control-Allow-Headers", "*");
                corsHeaders.put("Access-Control-Max-Age", "86400");
                return new WebResourceResponse(
                    "text/plain",
                    "utf-8",
                    200,
                    "OK",
                    corsHeaders,
                    new ByteArrayInputStream(new byte[0])
                );
            }

            try {
                HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(15000);
                conn.setRequestMethod(request.getMethod() != null ? request.getMethod() : "GET");
                conn.setRequestProperty("User-Agent", rule.userAgent);
                conn.setRequestProperty("Referer", rule.referer);
                try {
                    URL refUrl = new URL(rule.referer);
                    conn.setRequestProperty("Origin", refUrl.getProtocol() + "://" + refUrl.getHost());
                } catch (Exception ignored) {}

                Map<String, String> reqHeaders = request.getRequestHeaders();
                if (reqHeaders != null && reqHeaders.containsKey("Range")) {
                    conn.setRequestProperty("Range", reqHeaders.get("Range"));
                }

                int status = conn.getResponseCode();
                String reason = conn.getResponseMessage() != null && !conn.getResponseMessage().isEmpty()
                    ? conn.getResponseMessage()
                    : "OK";
                String contentType = conn.getContentType();
                String mimeType = "application/octet-stream";
                String encoding = null;
                if (contentType != null && !contentType.isEmpty()) {
                    String[] parts = contentType.split(";");
                    mimeType = parts[0].trim();
                    for (int i = 1; i < parts.length; i++) {
                        String p = parts[i].trim();
                        if (p.toLowerCase().startsWith("charset=")) {
                            encoding = p.substring(8).trim();
                        }
                    }
                } else if (url.toLowerCase().contains(".m3u8")) {
                    mimeType = "application/vnd.apple.mpegurl";
                } else if (url.toLowerCase().contains(".ts")) {
                    mimeType = "video/mp2t";
                } else if (url.toLowerCase().contains(".mp4")) {
                    mimeType = "video/mp4";
                } else if (url.toLowerCase().contains(".webm")) {
                    mimeType = "video/webm";
                }

                Map<String, String> respHeaders = new HashMap<>();
                respHeaders.put("Access-Control-Allow-Origin", "*");
                respHeaders.put("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");
                String contentRange = conn.getHeaderField("Content-Range");
                if (contentRange != null) respHeaders.put("Content-Range", contentRange);
                String acceptRanges = conn.getHeaderField("Accept-Ranges");
                if (acceptRanges != null) respHeaders.put("Accept-Ranges", acceptRanges);
                String contentLen = conn.getHeaderField("Content-Length");
                if (contentLen != null) respHeaders.put("Content-Length", contentLen);

                InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
                if (stream == null) stream = new ByteArrayInputStream(new byte[0]);
                return new WebResourceResponse(mimeType, encoding, status, reason, respHeaders, stream);
            } catch (Exception e) {
                return super.shouldInterceptRequest(view, request);
            }
        }
    }
}
