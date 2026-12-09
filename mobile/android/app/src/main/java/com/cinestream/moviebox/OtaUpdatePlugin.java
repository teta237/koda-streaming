package com.cinestream.moviebox;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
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

    @PluginMethod
    public void getCurrentVersion(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("version", prefs.getString(KEY_BUNDLE_VERSION, "1.0.0"));
        ret.put("path", prefs.getString(KEY_BUNDLE_PATH, ""));
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndApply(PluginCall call) {
        String version = call.getString("version");
        JSArray files = call.getArray("files");
        if (version == null || files == null || files.length() == 0) {
            call.reject("Version et liste de fichiers OTA requises.");
            return;
        }

        new Thread(() -> {
            try {
                File targetDir = new File(getContext().getFilesDir(), "ota_bundles/" + version);
                if (!targetDir.exists()) {
                    targetDir.mkdirs();
                }

                for (int i = 0; i < files.length(); i++) {
                    JSONObject item = files.getJSONObject(i);
                    String relPath = item.getString("path");
                    String fileUrl = item.getString("url");

                    File outFile = new File(targetDir, relPath);
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) {
                        parent.mkdirs();
                    }

                    HttpURLConnection conn = (HttpURLConnection) new URL(fileUrl).openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.connect();
                    if (conn.getResponseCode() >= 400) {
                        throw new RuntimeException("HTTP " + conn.getResponseCode() + " for " + fileUrl);
                    }

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream out = new FileOutputStream(outFile)) {
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            out.write(buf, 0, n);
                        }
                    }
                    conn.disconnect();
                }

                File indexFile = new File(targetDir, "index.html");
                if (!indexFile.exists()) {
                    call.reject("Bundle OTA invalide (index.html manquant).");
                    return;
                }

                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                    .putString(KEY_BUNDLE_PATH, targetDir.getAbsolutePath())
                    .putString(KEY_BUNDLE_VERSION, version)
                    .apply();

                getActivity().runOnUiThread(() -> {
                    getBridge().setServerBasePath(targetDir.getAbsolutePath());
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    ret.put("version", version);
                    ret.put("path", targetDir.getAbsolutePath());
                    call.resolve(ret);
                });
            } catch (Exception e) {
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
                        Uri apkUri = FileProvider.getUriForFile(
                            getContext(),
                            getContext().getPackageName() + ".fileprovider",
                            apkFile
                        );
                        Intent intent = new Intent(Intent.ACTION_VIEW);
                        intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        getContext().startActivity(intent);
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
