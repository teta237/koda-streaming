package com.cinestream.moviebox;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativeVideoPlayer")
public class NativeVideoPlayerPlugin extends Plugin {

    public static final String DEFAULT_UA =
        "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

    public static class StreamRule {
        public final String host;
        public final String referer;
        public final String userAgent;
        public final long expiresAt;

        public StreamRule(String host, String referer, String userAgent) {
            this.host = host;
            this.referer = referer;
            this.userAgent = userAgent;
            this.expiresAt = System.currentTimeMillis() + (4 * 3600 * 1000L);
        }
    }

    private static volatile StreamRule activeStreamRule = null;

    public static StreamRule getRuleForUrl(String url) {
        if (url == null) return null;
        try {
            Uri uri = Uri.parse(url);
            String reqHost = uri.getHost();
            if (reqHost == null) return null;
            reqHost = reqHost.toLowerCase();
            if (reqHost.equals("127.0.0.1") || reqHost.equals("localhost") || reqHost.contains("koda-app-stream.workers.dev")) {
                return null;
            }
            String lower = url.toLowerCase();
            if ((reqHost.equals("phncdn.com") || reqHost.endsWith(".phncdn.com"))
                && (lower.contains(".webm") || lower.contains(".mp4") || lower.contains(".m3u8") || lower.contains(".ts"))) {
                return new StreamRule(reqHost, "https://www.pornhub.com/", DEFAULT_UA);
            }
            StreamRule rule = activeStreamRule;
            if (rule == null) return null;
            if (System.currentTimeMillis() > rule.expiresAt) {
                activeStreamRule = null;
                return null;
            }
            boolean isMediaChunk =
                lower.contains(".m3u8") ||
                lower.contains(".ts") ||
                lower.contains(".m4s") ||
                lower.contains(".aac") ||
                lower.contains(".key") ||
                lower.contains(".mp4") ||
                lower.contains(".webm") ||
                lower.contains("/hls2/") ||
                lower.contains("/hls/");
            if (reqHost.equals(rule.host) || isMediaChunk) {
                return rule;
            }
        } catch (Exception ignored) {}
        return null;
    }

    @PluginMethod
    public void registerStreamHeaders(PluginCall call) {
        String streamUrl = call.getString("streamUrl", "");
        String referer = call.getString("referer", "");
        String userAgent = call.getString("userAgent", DEFAULT_UA);

        if (streamUrl == null || streamUrl.isEmpty() || referer == null || referer.isEmpty()) {
            activeStreamRule = null;
            call.resolve();
            return;
        }

        try {
            Uri uri = Uri.parse(streamUrl);
            String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";
            activeStreamRule = new StreamRule(host, referer, userAgent != null && !userAgent.isEmpty() ? userAgent : DEFAULT_UA);
        } catch (Exception e) {
            activeStreamRule = null;
        }
        call.resolve();
    }

    @PluginMethod
    public void clearStreamHeaders(PluginCall call) {
        activeStreamRule = null;
        call.resolve();
    }

    @PluginMethod
    public void playNative(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.isEmpty()) {
            call.reject("Missing video URL");
            return;
        }

        String title = call.getString("title", "Lecture vidéo");
        String subtitle = call.getString("subtitle", "");
        String referer = call.getString("referer", "");
        String userAgent = call.getString("userAgent", DEFAULT_UA);
        double startPositionSec = call.getDouble("startPositionSec", 0.0);

        Intent intent = new Intent(getContext(), NativeVideoActivity.class);
        intent.putExtra(NativeVideoActivity.EXTRA_URL, url);
        intent.putExtra(NativeVideoActivity.EXTRA_TITLE, title);
        intent.putExtra(NativeVideoActivity.EXTRA_SUBTITLE, subtitle);
        intent.putExtra(NativeVideoActivity.EXTRA_REFERER, referer);
        intent.putExtra(NativeVideoActivity.EXTRA_USER_AGENT, userAgent);
        intent.putExtra(NativeVideoActivity.EXTRA_START_POS_MS, (long) (Math.max(0.0, startPositionSec) * 1000L));

        startActivityForResult(call, intent, "onNativePlayerResult");
    }

    @ActivityCallback
    private void onNativePlayerResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            Intent data = result.getData();
            long posMs = data.getLongExtra(NativeVideoActivity.EXTRA_RESULT_POS_MS, 0L);
            long durMs = data.getLongExtra(NativeVideoActivity.EXTRA_RESULT_DUR_MS, 0L);
            boolean completed = data.getBooleanExtra(NativeVideoActivity.EXTRA_RESULT_COMPLETED, false);
            boolean hasError = data.getBooleanExtra(NativeVideoActivity.EXTRA_RESULT_ERROR, false);

            ret.put("positionSec", posMs / 1000.0);
            ret.put("durationSec", durMs / 1000.0);
            ret.put("completed", completed);
            ret.put("error", hasError);
        } else {
            ret.put("positionSec", 0.0);
            ret.put("durationSec", 0.0);
            ret.put("completed", false);
            ret.put("error", false);
        }
        call.resolve(ret);
    }
}
