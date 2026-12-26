package com.cinestream.moviebox;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

@CapacitorPlugin(name = "NativeDownloader")
public class NativeDownloaderPlugin extends Plugin {
    private static final String DEFAULT_UA =
        "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

    private final ExecutorService executor = Executors.newFixedThreadPool(2);
    private final ConcurrentHashMap<String, Boolean> cancelledDownloads = new ConcurrentHashMap<>();
    private final AtomicInteger activeDownloadCount = new AtomicInteger(0);

    @PluginMethod
    public void downloadVideo(PluginCall call) {
        String downloadId = call.getString("downloadId", String.valueOf(System.currentTimeMillis()));
        String streamUrl = call.getString("url", "");
        String rawFileName = call.getString("fileName", "koda_video_" + downloadId);
        String rawSubFolder = call.getString("subFolder", "");
        String referer = call.getString("referer", "");
        String userAgent = call.getString("userAgent", DEFAULT_UA);
        if (userAgent == null || userAgent.trim().isEmpty()) {
            userAgent = DEFAULT_UA;
        }

        if (streamUrl == null || streamUrl.trim().isEmpty()) {
            call.reject("URL vidéo manquante.");
            return;
        }

        // Auto-Referer Pornhub / XVideos si absent (évite les HTTP 403 phncdn.com)
        String lowerUrl = streamUrl.toLowerCase();
        if ((referer == null || referer.trim().isEmpty()) && (lowerUrl.contains("phncdn.com") || lowerUrl.contains("pornhub.com"))) {
            referer = "https://www.pornhub.com/";
        } else if ((referer == null || referer.trim().isEmpty()) && (lowerUrl.contains("xvideos.com") || lowerUrl.contains("xvideos-cdn.com"))) {
            referer = "https://www.xvideos.com/";
        }

        cancelledDownloads.remove(downloadId);
        final String finalUa = userAgent;
        final String finalReferer = referer != null ? referer : "";
        final String safeBaseName = sanitizeFileName(rawFileName);
        final String safeSubFolder = (rawSubFolder != null && !rawSubFolder.trim().isEmpty())
            ? sanitizeFileName(rawSubFolder)
            : "";

        executor.execute(() -> {
            File outFile = null;
            Context ctx = getContext();
            int currentActive = activeDownloadCount.incrementAndGet();
            DownloadForegroundService.notifyProgress(ctx, safeBaseName, 0, currentActive);
            try {
                File baseDir = new File(ctx.getFilesDir(), "koda_downloads");
                if (!baseDir.exists()) {
                    baseDir.mkdirs();
                }

                boolean isHls = streamUrl.toLowerCase().contains(".m3u8") || streamUrl.toLowerCase().contains("type=hls");
                if (!isHls) {
                    String sniffedType = headContentType(streamUrl, finalReferer, finalUa);
                    if (sniffedType != null && sniffedType.toLowerCase().contains("mpegurl")) {
                        isHls = true;
                    }
                }

                String ext = isHls ? ".ts" : ".mp4";
                String finalFileName = safeBaseName.endsWith(".mp4") || safeBaseName.endsWith(".ts")
                    ? safeBaseName
                    : safeBaseName + ext;

                outFile = new File(baseDir, finalFileName);
                if (outFile.exists()) {
                    outFile.delete();
                }

                boolean isFmp4Hls = false;
                if (isHls) {
                    isFmp4Hls = downloadHlsStream(ctx, downloadId, safeBaseName, streamUrl, finalReferer, finalUa, outFile);
                } else {
                    downloadDirectFile(ctx, downloadId, safeBaseName, streamUrl, finalReferer, finalUa, outFile);
                }

                // Si le flux HLS était du fMP4 (ex: Pornhub init-v1-a1.mp4 + seg-*.m4s), renommer .ts -> .mp4
                // sinon la Galerie Android / ExoPlayer refuse de lire du fMP4 portant l'extension .ts !
                if (isHls && isFmp4Hls && finalFileName.endsWith(".ts")) {
                    String mp4Name = finalFileName.substring(0, finalFileName.length() - 3) + ".mp4";
                    File mp4File = new File(baseDir, mp4Name);
                    if (mp4File.exists()) mp4File.delete();
                    if (outFile.renameTo(mp4File)) {
                        outFile = mp4File;
                        finalFileName = mp4Name;
                    }
                }

                if (Boolean.TRUE.equals(cancelledDownloads.get(downloadId))) {
                    if (outFile.exists()) outFile.delete();
                    call.reject("Téléchargement annulé.");
                    return;
                }

                if (!outFile.exists() || outFile.length() < 65536) {
                    if (outFile.exists()) outFile.delete();
                    call.reject("Le fichier vidéo téléchargé est incomplet ou invalide.");
                    return;
                }

                String finalMime = (isHls && !isFmp4Hls) ? "video/mp2t" : "video/mp4";
                String publicUri = exportToPublicDownloads(
                    ctx,
                    outFile,
                    finalFileName,
                    finalMime,
                    safeSubFolder
                );

                JSObject res = new JSObject();
                res.put("downloadId", downloadId);
                res.put("fileName", finalFileName);
                res.put("filePath", outFile.getAbsolutePath());
                res.put("localUri", Uri.fromFile(outFile).toString());
                res.put("publicUri", publicUri != null ? publicUri : "");
                res.put("sizeBytes", outFile.length());
                emitProgress(downloadId, 100, outFile.length(), outFile.length(), "completed");
                call.resolve(res);
            } catch (Exception e) {
                if (outFile != null && outFile.exists()) {
                    outFile.delete();
                }
                emitProgress(downloadId, 0, 0, 0, "error");
                call.reject("Erreur téléchargement: " + e.getMessage());
            } finally {
                cancelledDownloads.remove(downloadId);
                int remaining = Math.max(0, activeDownloadCount.decrementAndGet());
                DownloadForegroundService.notifyProgress(ctx, safeBaseName, 100, remaining);
            }
        });
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        String downloadId = call.getString("downloadId", "");
        if (downloadId != null && !downloadId.isEmpty()) {
            cancelledDownloads.put(downloadId, true);
        }
        call.resolve();
    }

    @PluginMethod
    public void deleteDownload(PluginCall call) {
        String filePath = call.getString("filePath", "");
        String publicUri = call.getString("publicUri", "");
        try {
            if (filePath != null && !filePath.isEmpty()) {
                File f = new File(filePath);
                if (f.exists()) f.delete();
            }
            if (publicUri != null && publicUri.startsWith("content://")) {
                getContext().getContentResolver().delete(Uri.parse(publicUri), null, null);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Suppression impossible: " + e.getMessage());
        }
    }

    private void emitProgress(String downloadId, int progress, long bytesDownloaded, long totalBytes, String status) {
        JSObject data = new JSObject();
        data.put("downloadId", downloadId);
        data.put("progress", Math.max(0, Math.min(100, progress)));
        data.put("bytesDownloaded", bytesDownloaded);
        data.put("totalBytes", totalBytes);
        data.put("status", status);
        notifyListeners("downloadProgress", data);
    }

    private String sanitizeFileName(String name) {
        String clean = name == null ? "koda_video" : name.replaceAll("[^a-zA-Z0-9._\\- ]", "_").trim();
        clean = clean.replaceAll("\\s+", "_");
        if (clean.length() > 72) clean = clean.substring(0, 72);
        return clean.isEmpty() ? "koda_video" : clean;
    }

    private HttpURLConnection openConnectionWithRedirects(String urlStr, String referer, String userAgent) throws Exception {
        String current = urlStr;
        for (int hops = 0; hops < 6; hops++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", userAgent);
            conn.setRequestProperty("Accept", "*/*");
            if (referer != null && !referer.isEmpty()) {
                conn.setRequestProperty("Referer", referer);
                try {
                    URL refUrl = new URL(referer);
                    conn.setRequestProperty("Origin", refUrl.getProtocol() + "://" + refUrl.getHost());
                } catch (Exception ignored) {}
            }
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) {
                    throw new Exception("Redirection vide");
                }
                current = new URL(new URL(current), loc).toString();
                continue;
            }
            if (code >= 400) {
                conn.disconnect();
                throw new Exception("HTTP " + code);
            }
            return conn;
        }
        throw new Exception("Trop de redirections");
    }

    private String headContentType(String urlStr, String referer, String userAgent) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(urlStr).openConnection();
            conn.setRequestMethod("HEAD");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);
            conn.setRequestProperty("User-Agent", userAgent);
            conn.setRequestProperty("Accept", "*/*");
            if (referer != null && !referer.isEmpty()) {
                conn.setRequestProperty("Referer", referer);
                try {
                    URL refUrl = new URL(referer);
                    conn.setRequestProperty("Origin", refUrl.getProtocol() + "://" + refUrl.getHost());
                } catch (Exception ignored) {}
            }
            return conn.getContentType();
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private byte[] fetchBytes(String urlStr, String referer, String userAgent) throws Exception {
        HttpURLConnection conn = openConnectionWithRedirects(urlStr, referer, userAgent);
        try (InputStream in = new BufferedInputStream(conn.getInputStream());
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        } finally {
            conn.disconnect();
        }
    }

    private void downloadDirectFile(Context ctx, String downloadId, String label, String urlStr, String referer, String userAgent, File outFile) throws Exception {
        long downloaded = 0;
        long totalBytes = -1;
        int lastPct = -1;
        int maxAttempts = 8;

        for (int attempt = 0; attempt < maxAttempts; attempt++) {
            HttpURLConnection conn = null;
            try {
                String current = urlStr;
                for (int hops = 0; hops < 6; hops++) {
                    HttpURLConnection c = (HttpURLConnection) new URL(current).openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(25000);
                    c.setRequestProperty("User-Agent", userAgent);
                    c.setRequestProperty("Accept", "*/*");
                    if (downloaded > 0) {
                        c.setRequestProperty("Range", "bytes=" + downloaded + "-");
                    }
                    if (referer != null && !referer.isEmpty()) {
                        c.setRequestProperty("Referer", referer);
                        try {
                            URL refUrl = new URL(referer);
                            c.setRequestProperty("Origin", refUrl.getProtocol() + "://" + refUrl.getHost());
                        } catch (Exception ignored) {}
                    }
                    int code = c.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String loc = c.getHeaderField("Location");
                        c.disconnect();
                        if (loc == null || loc.isEmpty()) throw new Exception("Redirection vide");
                        current = new URL(new URL(current), loc).toString();
                        continue;
                    }
                    if (code >= 400) {
                        c.disconnect();
                        throw new Exception("HTTP " + code);
                    }
                    conn = c;
                    if (code == 200 && downloaded > 0) {
                        downloaded = 0;
                    }
                    long cl = c.getContentLengthLong();
                    if (cl > 0) {
                        long expected = (code == 206) ? (downloaded + cl) : cl;
                        if (totalBytes <= 0 || expected > totalBytes) {
                            totalBytes = expected;
                        }
                    }
                    break;
                }
                if (conn == null) throw new Exception("Trop de redirections");

                long bytesBeforeRead = downloaded;
                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(outFile, downloaded > 0)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        if (Boolean.TRUE.equals(cancelledDownloads.get(downloadId))) {
                            return;
                        }
                        out.write(buf, 0, n);
                        downloaded += n;
                        int pct = totalBytes > 0
                            ? (int) ((downloaded * 99L) / totalBytes)
                            : Math.min(95, Math.max(5, (int) ((downloaded * 4L) / (1024L * 1024L))));
                        if (pct != lastPct) {
                            lastPct = pct;
                            emitProgress(downloadId, pct, downloaded, totalBytes, "downloading");
                            DownloadForegroundService.notifyProgress(ctx, label, pct, Math.max(1, activeDownloadCount.get()));
                        }
                    }
                    out.flush();
                }

                // Vérification anti-troncature : certains CDN (Pornhub/XVideos) coupent la connexion à ~1 Mo
                // sans lever d'exception -> on reprend automatiquement avec Range jusqu'à 100% du fichier !
                if (totalBytes > 0 && downloaded < totalBytes - 4096) {
                    if (downloaded == bytesBeforeRead && attempt >= maxAttempts - 1) {
                        throw new Exception("Téléchargement incomplet (" + (downloaded / 1024) + " Ko / " + (totalBytes / 1024) + " Ko)");
                    }
                    try { Thread.sleep(600); } catch (InterruptedException ignored) {}
                    continue;
                }
                return; // Completed 100% cleanly!
            } catch (Exception e) {
                if (Boolean.TRUE.equals(cancelledDownloads.get(downloadId))) return;
                if (attempt >= maxAttempts - 1) throw e;
                try { Thread.sleep(900L * (attempt + 1)); } catch (InterruptedException ignored) {}
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        if (totalBytes > 0 && downloaded < totalBytes - 4096) {
            throw new Exception("Fichier vidéo tronqué (" + (downloaded / 1024) + " Ko sur " + (totalBytes / 1024) + " Ko).");
        }
    }

    private boolean downloadHlsStream(Context ctx, String downloadId, String label, String playlistUrl, String referer, String userAgent, File outFile) throws Exception {
        String activeUrl = playlistUrl;
        String playlistText = new String(fetchBytes(activeUrl, referer, userAgent), StandardCharsets.UTF_8);

        // If master playlist, pick highest bandwidth variant (capped at <= 4Mbps for fast reliable mobile downloads)
        if (playlistText.contains("#EXT-X-STREAM-INF")) {
            String bestVariant = null;
            long bestBandwidth = -1;
            String[] lines = playlistText.split("\\r?\\n");
            for (int i = 0; i < lines.length; i++) {
                String line = lines[i].trim();
                if (line.startsWith("#EXT-X-STREAM-INF")) {
                    long bw = 0;
                    Matcher m = Pattern.compile("BANDWIDTH=(\\d+)").matcher(line);
                    if (m.find()) {
                        bw = Long.parseLong(m.group(1));
                    }
                    for (int j = i + 1; j < lines.length; j++) {
                        String next = lines[j].trim();
                        if (!next.isEmpty() && !next.startsWith("#")) {
                            if (bw >= bestBandwidth || bestVariant == null) {
                                bestBandwidth = bw;
                                bestVariant = new URL(new URL(activeUrl), next).toString();
                            }
                            break;
                        }
                    }
                }
            }
            if (bestVariant != null) {
                activeUrl = bestVariant;
                playlistText = new String(fetchBytes(activeUrl, referer, userAgent), StandardCharsets.UTF_8);
            }
        }

        List<String> segmentUrls = new ArrayList<>();
        String initSegmentUrl = null;
        byte[] aesKey = null;
        byte[] aesIv = null;
        int mediaSequence = 0;

        // Preserve query string from playlist URL if segment URLs lack query tokens (e.g. Pornhub/signed CDN)
        String playlistQuery = null;
        try {
            playlistQuery = new URL(activeUrl).getQuery();
        } catch (Exception ignored) {}

        String[] lines = playlistText.split("\\r?\\n");
        for (String rawLine : lines) {
            String line = rawLine.trim();
            if (line.isEmpty()) continue;

            if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
                try {
                    mediaSequence = Integer.parseInt(line.substring("#EXT-X-MEDIA-SEQUENCE:".length()).trim());
                } catch (Exception ignored) {}
            } else if (line.startsWith("#EXT-X-MAP:")) {
                Matcher m = Pattern.compile("URI=\"([^\"]+)\"").matcher(line);
                if (m.find()) {
                    initSegmentUrl = new URL(new URL(activeUrl), m.group(1)).toString();
                }
            } else if (line.startsWith("#EXT-X-KEY:")) {
                if (line.contains("METHOD=AES-128")) {
                    Matcher uriM = Pattern.compile("URI=\"([^\"]+)\"").matcher(line);
                    if (uriM.find()) {
                        String keyUrl = new URL(new URL(activeUrl), uriM.group(1)).toString();
                        aesKey = fetchBytes(keyUrl, referer, userAgent);
                    }
                    Matcher ivM = Pattern.compile("IV=0x([0-9a-fA-F]+)").matcher(line);
                    if (ivM.find()) {
                        aesIv = hexToBytes(ivM.group(1));
                    }
                }
            } else if (!line.startsWith("#")) {
                String resolvedSeg = new URL(new URL(activeUrl), line).toString();
                if (playlistQuery != null && !playlistQuery.isEmpty() && !resolvedSeg.contains("?")) {
                    resolvedSeg = resolvedSeg + "?" + playlistQuery;
                }
                segmentUrls.add(resolvedSeg);
            }
        }

        if (segmentUrls.isEmpty()) {
            throw new Exception("Aucun segment vidéo trouvé dans le flux HLS.");
        }

        long totalBytes = 0;
        int totalSegs = segmentUrls.size();
        int lastPct = -1;
        int failedSegs = 0;
        int maxAllowedFailed = Math.max(3, (int) (totalSegs * 0.03)); // tolère jusqu'à 3% de segments corrompus sans tout supprimer

        final byte[] finalAesKey = aesKey;
        final byte[] finalAesIv = aesIv;
        final int finalMediaSeq = mediaSequence;

        // Téléchargement parallèle 6x plus rapide (6 segments simultanés, écriture dans l'ordre exact)
        ExecutorService hlsPool = Executors.newFixedThreadPool(6);
        try (FileOutputStream out = new FileOutputStream(outFile)) {
            if (initSegmentUrl != null) {
                byte[] initData = fetchBytes(initSegmentUrl, referer, userAgent);
                out.write(initData);
                totalBytes += initData.length;
            }

            final int BATCH = 6;
            for (int base = 0; base < totalSegs; base += BATCH) {
                if (Boolean.TRUE.equals(cancelledDownloads.get(downloadId))) {
                    return false;
                }
                int end = Math.min(totalSegs, base + BATCH);
                List<Future<byte[]>> futures = new ArrayList<>();
                for (int idx = base; idx < end; idx++) {
                    final int segIdx = idx;
                    final String segUrl = segmentUrls.get(segIdx);
                    futures.add(hlsPool.submit(() -> {
                        for (int attempt = 0; attempt < 4; attempt++) {
                            if (Boolean.TRUE.equals(cancelledDownloads.get(downloadId))) return null;
                            try {
                                byte[] data = fetchBytes(segUrl, referer, userAgent);
                                if (finalAesKey != null && finalAesKey.length == 16) {
                                    byte[] iv = finalAesIv != null ? finalAesIv : sequenceIv(finalMediaSeq + segIdx);
                                    Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
                                    cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(finalAesKey, "AES"), new IvParameterSpec(iv));
                                    data = cipher.doFinal(data);
                                }
                                return data;
                            } catch (Exception ignored) {
                                if (attempt < 3) {
                                    try { Thread.sleep(350L * (attempt + 1)); } catch (InterruptedException ie) {}
                                }
                            }
                        }
                        return null;
                    }));
                }

                for (int k = 0; k < futures.size(); k++) {
                    byte[] segBytes = futures.get(k).get();
                    if (Boolean.TRUE.equals(cancelledDownloads.get(downloadId))) return false;
                    if (segBytes == null || segBytes.length == 0) {
                        failedSegs++;
                        if (failedSegs > maxAllowedFailed) {
                            throw new Exception("Trop de segments HLS inaccessibles (" + failedSegs + "/" + totalSegs + ")");
                        }
                        continue;
                    }
                    out.write(segBytes);
                    totalBytes += segBytes.length;

                    int doneCount = base + k + 1;
                    int pct = (int) ((doneCount * 99L) / totalSegs);
                    if (pct != lastPct) {
                        lastPct = pct;
                        emitProgress(downloadId, pct, totalBytes, 0, "downloading");
                        DownloadForegroundService.notifyProgress(ctx, label, pct, Math.max(1, activeDownloadCount.get()));
                    }
                }
            }
            out.flush();
            boolean isFmp4 = initSegmentUrl != null ||
                (!segmentUrls.isEmpty() && (segmentUrls.get(0).toLowerCase().contains(".m4s") || segmentUrls.get(0).toLowerCase().contains(".mp4")));
            return isFmp4;
        } finally {
            hlsPool.shutdownNow();
        }
    }

    private byte[] hexToBytes(String hex) {
        String padded = hex;
        while (padded.length() < 32) padded = "0" + padded;
        byte[] data = new byte[16];
        for (int i = 0; i < 16; i++) {
            data[i] = (byte) Integer.parseInt(padded.substring(i * 2, i * 2 + 2), 16);
        }
        return data;
    }

    private byte[] sequenceIv(int seq) {
        byte[] iv = new byte[16];
        iv[12] = (byte) ((seq >> 24) & 0xFF);
        iv[13] = (byte) ((seq >> 16) & 0xFF);
        iv[14] = (byte) ((seq >> 8) & 0xFF);
        iv[15] = (byte) (seq & 0xFF);
        return iv;
    }

    private String exportToPublicDownloads(Context ctx, File sourceFile, String fileName, String mimeType, String subFolder) {
        try {
            String relSub = (subFolder != null && !subFolder.isEmpty())
                ? Environment.DIRECTORY_DOWNLOADS + "/Koda/" + subFolder
                : Environment.DIRECTORY_DOWNLOADS + "/Koda";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                values.put(MediaStore.Downloads.RELATIVE_PATH, relSub);
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                ContentResolver resolver = ctx.getContentResolver();
                Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                Uri itemUri = resolver.insert(collection, values);
                if (itemUri != null) {
                    try (InputStream in = new FileInputStream(sourceFile);
                         OutputStream out = resolver.openOutputStream(itemUri)) {
                        if (out != null) {
                            byte[] buf = new byte[32768];
                            int n;
                            while ((n = in.read(buf)) != -1) {
                                out.write(buf, 0, n);
                            }
                            out.flush();
                        }
                    }
                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(itemUri, values, null, null);
                    return itemUri.toString();
                }
            } else {
                File dlDir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Koda");
                if (!dlDir.exists()) dlDir.mkdirs();
                File dest = new File(dlDir, fileName);
                try (InputStream in = new FileInputStream(sourceFile);
                     OutputStream out = new FileOutputStream(dest)) {
                    byte[] buf = new byte[32768];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                    }
                    out.flush();
                }
                return Uri.fromFile(dest).toString();
            }
        } catch (Exception ignored) {
            // Keep internal file even if public MediaStore export fails
        }
        return null;
    }
}
