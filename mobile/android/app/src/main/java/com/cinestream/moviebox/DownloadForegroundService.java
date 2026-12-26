package com.cinestream.moviebox;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class DownloadForegroundService extends Service {
    public static final String CHANNEL_ID = "koda_downloads_channel";
    public static final int NOTIFICATION_ID = 4042;
    public static final String ACTION_UPDATE = "com.cinestream.moviebox.DOWNLOAD_UPDATE";
    public static final String ACTION_STOP = "com.cinestream.moviebox.DOWNLOAD_STOP";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_PROGRESS = "progress";
    public static final String EXTRA_ACTIVE_COUNT = "activeCount";

    private PowerManager.WakeLock wakeLock;

    public static void notifyProgress(Context ctx, String title, int progress, int activeCount) {
        if (ctx == null) return;
        try {
            Intent intent = new Intent(ctx, DownloadForegroundService.class);
            intent.setAction(activeCount > 0 ? ACTION_UPDATE : ACTION_STOP);
            intent.putExtra(EXTRA_TITLE, title != null ? title : "Téléchargement Koda");
            intent.putExtra(EXTRA_PROGRESS, Math.max(0, Math.min(100, progress)));
            intent.putExtra(EXTRA_ACTIVE_COUNT, activeCount);
            if (activeCount > 0) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    ctx.startForegroundService(intent);
                } else {
                    ctx.startService(intent);
                }
            } else {
                ctx.stopService(intent);
            }
        } catch (Throwable ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Koda::DownloadWakeLock");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire(60 * 60 * 1000L); // max 60 min safety timeout
            }
        } catch (Throwable ignored) {}
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : "Téléchargement en cours";
        int progress = intent != null ? intent.getIntExtra(EXTRA_PROGRESS, 0) : 0;
        int activeCount = intent != null ? intent.getIntExtra(EXTRA_ACTIVE_COUNT, 1) : 1;

        Notification notif = buildNotification(title, progress, activeCount);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(NOTIFICATION_ID, notif);
            }
        } catch (Throwable ignored) {}

        return START_NOT_STICKY;
    }

    private Notification buildNotification(String title, int progress, int activeCount) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                : PendingIntent.FLAG_UPDATE_CURRENT
        );

        String subText = activeCount > 1
            ? activeCount + " téléchargements en cours • " + progress + "%"
            : "Téléchargement en arrière-plan • " + progress + "%";

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(title != null && !title.isEmpty() ? title : "Koda")
            .setContentText(subText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setProgress(100, progress, progress <= 0)
            .setContentIntent(pi)
            .build();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Téléchargements Koda",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Progression des vidéos téléchargées en arrière-plan");
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    @Override
    public void onDestroy() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Throwable ignored) {}
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
