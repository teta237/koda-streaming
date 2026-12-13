package com.cinestream.moviebox;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.PowerManager;
import android.view.View;
import android.widget.RemoteViews;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;

public class KodaFirebaseMessagingService extends FirebaseMessagingService {
    private static final String CHANNEL_ID = "koda_high_priority";

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        try {
            PushNotificationsPlugin.onNewToken(token);
        } catch (Throwable ignored) {}
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        Map<String, String> data = remoteMessage.getData();
        String title = data.get("title");
        String body = data.get("body");
        String imageUrl = data.get("imageUrl");
        String ctaLabel = data.get("ctaLabel");
        String actionType = data.get("actionType");
        String targetMediaId = data.get("targetMediaId");
        String targetTab = data.get("targetTab");
        String targetUrl = data.get("targetUrl");
        String pushId = data.get("pushId");
        String targetVersion = data.get("targetVersion");
        String releaseId = data.get("releaseId");
        String otaPublishedAt = data.get("otaPublishedAt");

        OtaUpdatePlugin.promotePendingApkInstallIfCompleted(this);
        SharedPreferences prefs = getSharedPreferences(OtaUpdatePlugin.PREFS_NAME, Context.MODE_PRIVATE);
        String nativeVer = OtaUpdatePlugin.getPackageVersionName(this);
        if ("apk_update".equals(actionType)) {
            String installedRel = prefs.getString(OtaUpdatePlugin.KEY_INSTALLED_APK_RELEASE_ID, "");
            if ((releaseId != null && !releaseId.isEmpty() && releaseId.equals(installedRel))
                || (targetVersion != null && !targetVersion.isEmpty() && OtaUpdatePlugin.compareSemver(targetVersion, nativeVer) <= 0)) {
                return;
            }
        } else if ("ota_update".equals(actionType)) {
            String otaVer = prefs.getString(OtaUpdatePlugin.KEY_BUNDLE_VERSION, "");
            String otaPub = prefs.getString(OtaUpdatePlugin.KEY_OTA_PUBLISHED_AT, "");
            String effVer = (otaVer != null && !otaVer.isEmpty() && OtaUpdatePlugin.compareSemver(otaVer, nativeVer) > 0)
                ? otaVer
                : nativeVer;
            if ((otaPublishedAt != null && !otaPublishedAt.isEmpty() && otaPublishedAt.equals(otaPub))
                || (targetVersion != null && !targetVersion.isEmpty() && OtaUpdatePlugin.compareSemver(targetVersion, effVer) < 0)) {
                return;
            }
        }

        if (remoteMessage.getNotification() != null) {
            if (title == null || title.isEmpty()) title = remoteMessage.getNotification().getTitle();
            if (body == null || body.isEmpty()) body = remoteMessage.getNotification().getBody();
            if ((imageUrl == null || imageUrl.isEmpty()) && remoteMessage.getNotification().getImageUrl() != null) {
                imageUrl = remoteMessage.getNotification().getImageUrl().toString();
            }
        }

        if (title == null || title.isEmpty()) title = "Koda";
        if (body == null) body = "";
        if (ctaLabel == null || ctaLabel.trim().isEmpty()) {
            ctaLabel = "▶  Regarder";
        }
        String shortBody = shortenDescription(body, 115);

        wakeUpScreen();
        showDramaBoxStyleNotification(
            title,
            shortBody,
            imageUrl,
            ctaLabel,
            actionType != null ? actionType : "none",
            targetMediaId != null ? targetMediaId : "",
            targetTab != null ? targetTab : "",
            targetUrl != null ? targetUrl : "",
            pushId != null ? pushId : String.valueOf(System.currentTimeMillis())
        );
    }

    @SuppressWarnings("deprecation")
    private void wakeUpScreen() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null && !pm.isInteractive()) {
                PowerManager.WakeLock wl = pm.newWakeLock(
                    PowerManager.FULL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE,
                    "Koda:PushWakeLock"
                );
                wl.acquire(4500);
            }
        } catch (Throwable ignored) {}
    }

    private String shortenDescription(String text, int maxLen) {
        if (text == null) return "";
        String cleaned = text.replaceAll("\\s+", " ").trim();
        if (cleaned.length() <= maxLen) return cleaned;
        int sentenceEnd = -1;
        for (int i = 35; i < Math.min(cleaned.length(), maxLen); i++) {
            char ch = cleaned.charAt(i);
            if (ch == '.' || ch == '!' || ch == '?') {
                sentenceEnd = i + 1;
                break;
            }
        }
        if (sentenceEnd > 0) return cleaned.substring(0, sentenceEnd);
        int lastSpace = cleaned.lastIndexOf(' ', maxLen - 1);
        return (lastSpace > 40 ? cleaned.substring(0, lastSpace) : cleaned.substring(0, maxLen - 1)) + "…";
    }

    private Bitmap downloadRoundedBitmap(String urlStr) {
        if (urlStr == null || !urlStr.startsWith("http")) return null;
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(4000);
            conn.setReadTimeout(4500);
            conn.setRequestProperty("User-Agent", "Mozilla/5.0");
            conn.connect();
            if (conn.getResponseCode() >= 200 && conn.getResponseCode() < 300) {
                InputStream is = conn.getInputStream();
                Bitmap raw = BitmapFactory.decodeStream(is);
                is.close();
                if (raw != null) {
                    return roundCorners(raw, 18f);
                }
            }
        } catch (Throwable ignored) {
        } finally {
            if (conn != null) conn.disconnect();
        }
        return null;
    }

    private Bitmap roundCorners(Bitmap src, float radius) {
        int w = src.getWidth();
        int h = src.getHeight();
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(new RectF(0, 0, w, h), radius, radius, paint);
        return out;
    }

    private void showDramaBoxStyleNotification(
        String title,
        String body,
        String imageUrl,
        String ctaLabel,
        String actionType,
        String targetMediaId,
        String targetTab,
        String targetUrl,
        String pushId
    ) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Alertes Koda",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Nouveaux films, séries, animés, dramas et mises à jour Koda");
            channel.enableVibration(true);
            channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(channel);
        }

        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        intent.putExtra("koda_push_id", pushId);
        intent.putExtra("koda_push_title", title);
        intent.putExtra("koda_push_body", body);
        intent.putExtra("koda_push_imageUrl", imageUrl != null ? imageUrl : "");
        intent.putExtra("koda_push_actionType", actionType);
        intent.putExtra("koda_push_targetMediaId", targetMediaId);
        intent.putExtra("koda_push_targetTab", targetTab);
        intent.putExtra("koda_push_targetUrl", targetUrl);

        int notifId = (int) (System.currentTimeMillis() & 0x7FFFFFFF);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pendingIntent = PendingIntent.getActivity(this, notifId, intent, flags);

        Bitmap posterBitmap = downloadRoundedBitmap(imageUrl);

        RemoteViews collapsed = new RemoteViews(getPackageName(), R.layout.koda_notif_collapsed);
        collapsed.setTextViewText(R.id.notif_title, title);
        collapsed.setTextViewText(R.id.notif_body, body);
        if (posterBitmap != null) {
            collapsed.setImageViewBitmap(R.id.notif_thumb, posterBitmap);
            collapsed.setViewVisibility(R.id.notif_thumb, View.VISIBLE);
        } else {
            collapsed.setViewVisibility(R.id.notif_thumb, View.GONE);
        }

        RemoteViews expanded = new RemoteViews(getPackageName(), R.layout.koda_notif_expanded);
        expanded.setTextViewText(R.id.notif_title_big, title);
        expanded.setTextViewText(R.id.notif_body_big, body);
        expanded.setTextViewText(R.id.notif_cta_btn, ctaLabel);
        expanded.setOnClickPendingIntent(R.id.notif_cta_btn, pendingIntent);
        if (posterBitmap != null) {
            expanded.setImageViewBitmap(R.id.notif_poster, posterBitmap);
            expanded.setViewVisibility(R.id.notif_poster, View.VISIBLE);
        } else {
            expanded.setViewVisibility(R.id.notif_poster, View.GONE);
        }

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCustomContentView(collapsed)
            .setCustomBigContentView(expanded)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setAutoCancel(true)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION))
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setContentIntent(pendingIntent);

        nm.notify(notifId, builder.build());
    }
}
