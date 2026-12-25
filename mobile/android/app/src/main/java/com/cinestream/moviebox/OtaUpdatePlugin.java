package com.cinestream.moviebox;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "OtaUpdate")
public class OtaUpdatePlugin extends Plugin {
    public static final String PREFS_NAME = "koda_ota_prefs";
    public static final String KEY_BUNDLE_PATH = "active_ota_path";
    public static final String KEY_BUNDLE_VERSION = "active_ota_version";
    public static final String KEY_OTA_PUBLISHED_AT = "active_ota_published_at";
    public static final String KEY_OTA_HOST_APK_VERSION_CODE = "ota_host_apk_version_code";
    public static final String KEY_OTA_HOST_APK_UPDATE_TIME = "ota_host_apk_update_time";
    public static final String KEY_INSTALLED_APK_RELEASE_ID = "installed_apk_release_id";
    public static final String KEY_INSTALLED_APK_VERSION = "installed_apk_version";
    public static final String KEY_PENDING_APK_RELEASE_ID = "pending_apk_release_id";
    public static final String KEY_PENDING_APK_VERSION = "pending_apk_version";
    public static final String KEY_PENDING_APK_BASE_UPDATE_TIME = "pending_apk_base_update_time";

    private static PackageInfo getPackageInfoCompat(Context ctx) {
        try {
            PackageManager pm = ctx.getPackageManager();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                return pm.getPackageInfo(ctx.getPackageName(), PackageManager.PackageInfoFlags.of(0));
            }
            @SuppressWarnings("deprecation")
            PackageInfo info = pm.getPackageInfo(ctx.getPackageName(), 0);
            return info;
        } catch (Throwable ignored) {
            return null;
        }
    }

    public static String getPackageVersionName(Context ctx) {
        PackageInfo info = getPackageInfoCompat(ctx);
        if (info != null && info.versionName != null && !info.versionName.trim().isEmpty()) {
            return info.versionName.trim();
        }
        return "1.0.10";
    }

    @SuppressWarnings("deprecation")
    public static long getPackageVersionCode(Context ctx) {
        PackageInfo info = getPackageInfoCompat(ctx);
        if (info == null) return 0L;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return info.getLongVersionCode();
        }
        return info.versionCode;
    }

    public static long getPackageLastUpdateTime(Context ctx) {
        PackageInfo info = getPackageInfoCompat(ctx);
        return info != null ? info.lastUpdateTime : 0L;
    }

    public static int compareSemver(String a, String b) {
        String ca = (a != null ? a : "0.0.0").trim().replaceFirst("^[vV]", "");
        String cb = (b != null ? b : "0.0.0").trim().replaceFirst("^[vV]", "");
        String[] pa = ca.split("\\.");
        String[] pb = cb.split("\\.");
        int len = Math.max(Math.max(pa.length, pb.length), 3);
        for (int i = 0; i < len; i++) {
            int da = 0;
            int db = 0;
            if (i < pa.length) {
                try {
                    da = Integer.parseInt(pa[i].replaceAll("[^0-9]", ""));
                } catch (Throwable ignored) {}
            }
            if (i < pb.length) {
                try {
                    db = Integer.parseInt(pb[i].replaceAll("[^0-9]", ""));
                } catch (Throwable ignored) {}
            }
            if (da > db) return 1;
            if (da < db) return -1;
        }
        return 0;
    }

    public static synchronized void promotePendingApkInstallIfCompleted(Context ctx) {
        if (ctx == null) return;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            long baseUpdateTime = prefs.getLong(KEY_PENDING_APK_BASE_UPDATE_TIME, 0L);
            if (baseUpdateTime <= 0L) return;
            long currentLastUpdateTime = getPackageLastUpdateTime(ctx);
            if (currentLastUpdateTime > baseUpdateTime) {
                String relId = prefs.getString(KEY_PENDING_APK_RELEASE_ID, "");
                String ver = prefs.getString(KEY_PENDING_APK_VERSION, "");
                SharedPreferences.Editor editor = prefs.edit();
                if (relId != null && !relId.isEmpty()) {
                    editor.putString(KEY_INSTALLED_APK_RELEASE_ID, relId);
                }
                if (ver != null && !ver.isEmpty()) {
                    editor.putString(KEY_INSTALLED_APK_VERSION, ver);
                } else {
                    editor.putString(KEY_INSTALLED_APK_VERSION, getPackageVersionName(ctx));
                }
                editor.remove(KEY_PENDING_APK_RELEASE_ID)
                      .remove(KEY_PENDING_APK_VERSION)
                      .remove(KEY_PENDING_APK_BASE_UPDATE_TIME)
                      .commit();
            }
        } catch (Throwable ignored) {}
    }

    private static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) {
                deleteRecursively(child);
            }
        }
        file.delete();
    }

    @PluginMethod
    public void getAppIdentity(PluginCall call) {
        Context ctx = getContext();
        promotePendingApkInstallIfCompleted(ctx);
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("versionName", getPackageVersionName(ctx));
        ret.put("versionCode", getPackageVersionCode(ctx));
        ret.put("lastUpdateTime", getPackageLastUpdateTime(ctx));
        ret.put("otaVersion", prefs.getString(KEY_BUNDLE_VERSION, ""));
        ret.put("otaPublishedAt", prefs.getString(KEY_OTA_PUBLISHED_AT, ""));
        ret.put("installedApkReleaseId", prefs.getString(KEY_INSTALLED_APK_RELEASE_ID, ""));
        ret.put("installedApkVersion", prefs.getString(KEY_INSTALLED_APK_VERSION, ""));
        call.resolve(ret);
    }

    @PluginMethod
    public void getCurrentVersion(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String ver = prefs.getString(KEY_BUNDLE_VERSION, "");
        if (ver == null || ver.trim().isEmpty()) {
            ver = getPackageVersionName(ctx);
        }
        JSObject ret = new JSObject();
        ret.put("version", ver);
        ret.put("publishedAt", prefs.getString(KEY_OTA_PUBLISHED_AT, ""));
        ret.put("path", prefs.getString(KEY_BUNDLE_PATH, ""));
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndApply(PluginCall call) {
        String version = call.getString("version");
        String publishedAtRaw = call.getString("publishedAt");
        final String publishedAt = publishedAtRaw != null ? publishedAtRaw.trim() : "";
        final boolean silent = Boolean.TRUE.equals(call.getBoolean("silent", false));
        JSArray files = call.getArray("files");
        if (version == null || version.trim().isEmpty() || files == null || files.length() == 0) {
            call.reject("Version et liste de fichiers OTA requises.");
            return;
        }
        final String cleanVersion = version.trim();
        final String safeDirName = cleanVersion.replaceAll("[^a-zA-Z0-9._-]", "_");

        new Thread(() -> {
            File tempDir = null;
            try {
                File otaRoot = new File(getContext().getFilesDir(), "ota_bundles");
                if (!otaRoot.exists()) {
                    otaRoot.mkdirs();
                }
                tempDir = new File(otaRoot, safeDirName + ".tmp");
                deleteRecursively(tempDir);
                tempDir.mkdirs();
                String tempCanonical = tempDir.getCanonicalPath();

                for (int i = 0; i < files.length(); i++) {
                    JSONObject item = files.getJSONObject(i);
                    String relPath = item.getString("path");
                    String fileUrl = item.getString("url");

                    File outFile = new File(tempDir, relPath);
                    if (!outFile.getCanonicalPath().startsWith(tempCanonical + File.separator)) {
                        throw new SecurityException("Chemin OTA invalide: " + relPath);
                    }
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) {
                        parent.mkdirs();
                    }

                    Exception lastFileErr = null;
                    for (int attempt = 1; attempt <= 3; attempt++) {
                        HttpURLConnection conn = null;
                        try {
                            conn = (HttpURLConnection) new URL(fileUrl).openConnection();
                            conn.setConnectTimeout(15000);
                            conn.setReadTimeout(30000);
                            conn.connect();
                            int code = conn.getResponseCode();
                            if (code >= 400) {
                                throw new RuntimeException("HTTP " + code + " for " + fileUrl);
                            }
                            try (InputStream in = conn.getInputStream();
                                 FileOutputStream out = new FileOutputStream(outFile)) {
                                byte[] buf = new byte[8192];
                                int n;
                                while ((n = in.read(buf)) > 0) {
                                    out.write(buf, 0, n);
                                }
                            }
                            lastFileErr = null;
                            break;
                        } catch (Exception fe) {
                            lastFileErr = fe;
                            if (attempt < 3) {
                                try { Thread.sleep(800L * attempt); } catch (InterruptedException ignored) {}
                            }
                        } finally {
                            if (conn != null) conn.disconnect();
                        }
                    }
                    if (lastFileErr != null) {
                        throw lastFileErr;
                    }
                }

                File tempIndexFile = new File(tempDir, "index.html");
                if (!tempIndexFile.exists()) {
                    deleteRecursively(tempDir);
                    call.reject("Bundle OTA invalide (index.html manquant).");
                    return;
                }

                File targetDir = new File(otaRoot, safeDirName);
                deleteRecursively(targetDir);
                if (!tempDir.renameTo(targetDir)) {
                    throw new RuntimeException("Impossible d'activer le dossier OTA final.");
                }

                Context ctx = getContext();
                SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString(KEY_BUNDLE_PATH, targetDir.getAbsolutePath())
                    .putString(KEY_BUNDLE_VERSION, cleanVersion)
                    .putString(KEY_OTA_PUBLISHED_AT, publishedAt)
                    .putLong(KEY_OTA_HOST_APK_VERSION_CODE, getPackageVersionCode(ctx))
                    .putLong(KEY_OTA_HOST_APK_UPDATE_TIME, getPackageLastUpdateTime(ctx))
                    .commit();

                getActivity().runOnUiThread(() -> {
                    if (!silent) {
                        getBridge().setServerBasePath(targetDir.getAbsolutePath());
                    }
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    ret.put("version", cleanVersion);
                    ret.put("publishedAt", publishedAt);
                    ret.put("path", targetDir.getAbsolutePath());
                    ret.put("stagedForNextLaunch", silent);
                    call.resolve(ret);
                });
            } catch (Exception e) {
                deleteRecursively(tempDir);
                call.reject("Echec OTA: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void setOrientation(PluginCall call) {
        String mode = call.getString("mode", "portrait");
        getActivity().runOnUiThread(() -> {
            View decorView = getActivity().getWindow().getDecorView();
            if ("landscape".equals(mode)) {
                getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                decorView.setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                );
            } else if ("sensor".equals(mode)) {
                getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR);
                decorView.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            } else {
                getActivity().setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
                decorView.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        String apkUrl = call.getString("url");
        String releaseIdRaw = call.getString("releaseId");
        String versionRaw = call.getString("version");
        final String releaseId = releaseIdRaw != null ? releaseIdRaw.trim() : "";
        final String targetVersion = versionRaw != null ? versionRaw.trim() : "";
        if (apkUrl == null || apkUrl.isEmpty()) {
            call.reject("URL APK manquante.");
            return;
        }

        new Thread(() -> {
            try {
                File apkFile = new File(getContext().getCacheDir(), "koda-update.apk");
                if (apkFile.exists()) {
                    apkFile.delete();
                }

                HttpURLConnection conn = (HttpURLConnection) new URL(apkUrl).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(120000);
                conn.connect();
                if (conn.getResponseCode() >= 400) {
                    throw new RuntimeException("HTTP " + conn.getResponseCode());
                }

                long totalLength = conn.getContentLengthLong();
                long downloaded = 0;
                int lastPercent = -1;

                try (InputStream in = conn.getInputStream();
                     FileOutputStream out = new FileOutputStream(apkFile)) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        downloaded += n;
                        if (totalLength > 0) {
                            int percent = (int) Math.min(100, (downloaded * 100L) / totalLength);
                            if (percent != lastPercent) {
                                lastPercent = percent;
                                JSObject progress = new JSObject();
                                progress.put("percent", percent);
                                notifyListeners("apkDownloadProgress", progress);
                            }
                        }
                    }
                }
                conn.disconnect();

                getActivity().runOnUiThread(() -> {
                    try {
                        Context ctx = getContext();
                        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                        prefs.edit()
                            .putString(KEY_PENDING_APK_RELEASE_ID, releaseId)
                            .putString(KEY_PENDING_APK_VERSION, targetVersion)
                            .putLong(KEY_PENDING_APK_BASE_UPDATE_TIME, getPackageLastUpdateTime(ctx))
                            .commit();

                        Uri apkUri = FileProvider.getUriForFile(
                            ctx,
                            ctx.getPackageName() + ".fileprovider",
                            apkFile
                        );
                        Intent intent = new Intent(Intent.ACTION_VIEW);
                        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        ctx.startActivity(intent);
                        JSObject ret = new JSObject();
                        ret.put("success", true);
                        call.resolve(ret);
                    } catch (Exception ex) {
                        call.reject("Impossible d'ouvrir l'installeur APK: " + ex.getMessage());
                    }
                });
            } catch (Exception e) {
                call.reject("Échec téléchargement APK: " + e.getMessage());
            }
        }).start();
    }
}
