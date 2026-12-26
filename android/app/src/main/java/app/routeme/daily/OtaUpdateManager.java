package app.routeme.daily;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

public class OtaUpdateManager {

    private static final String PREFS = "routeme_ota";
    private static final String KEY_WEB_HASH = "active_web_hash";
    private static final String KEY_BASE_APK_VERSION = "base_apk_version_code";

    private static final String DIR_ACTIVE = "ota_active";
    private static final String DIR_NEXT = "ota_next";
    private static final String DIR_OLD = "ota_old";

    public static int getInstalledApkVersionCode(Context ctx) {
        try {
            PackageInfo info = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            return (int) code;
        } catch (Exception e) {
            return 1;
        }
    }

    public static String getActiveWebHash(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int baseApk = prefs.getInt(KEY_BASE_APK_VERSION, -1);
        if (baseApk != getInstalledApkVersionCode(ctx)) {
            return "";
        }
        File activeDir = new File(ctx.getFilesDir(), DIR_ACTIVE);
        File indexFile = new File(activeDir, "index.html");
        if (!indexFile.exists()) return "";
        return prefs.getString(KEY_WEB_HASH, "");
    }

    public static String getActiveBundlePath(Context ctx) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        int currentApk = getInstalledApkVersionCode(ctx);
        int baseApk = prefs.getInt(KEY_BASE_APK_VERSION, -1);
        File activeDir = new File(ctx.getFilesDir(), DIR_ACTIVE);

        // If user installed a newer APK, discard old OTA bundle so built-in assets load cleanly
        if (baseApk != -1 && baseApk != currentApk) {
            deleteRecursive(activeDir);
            prefs.edit().remove(KEY_WEB_HASH).remove(KEY_BASE_APK_VERSION).apply();
            return null;
        }

        File indexFile = new File(activeDir, "index.html");
        if (activeDir.isDirectory() && indexFile.exists()) {
            return activeDir.getAbsolutePath();
        }
        return null;
    }

    public static String downloadAndApply(Context ctx, String bundleUrl, String webHash) throws Exception {
        File filesDir = ctx.getFilesDir();
        File nextDir = new File(filesDir, DIR_NEXT);
        File activeDir = new File(filesDir, DIR_ACTIVE);
        File oldDir = new File(filesDir, DIR_OLD);

        deleteRecursive(nextDir);
        if (!nextDir.mkdirs()) {
            throw new Exception("Could not create OTA staging directory");
        }

        String nextCanonical = nextDir.getCanonicalPath();
        HttpURLConnection conn = null;
        try {
            URL url = new URL(bundleUrl);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("Cache-Control", "no-cache");

            int code = conn.getResponseCode();
            if (code != HttpURLConnection.HTTP_OK) {
                throw new Exception("OTA download failed with HTTP " + code);
            }

            try (InputStream rawIn = new BufferedInputStream(conn.getInputStream());
                 ZipInputStream zis = new ZipInputStream(rawIn)) {
                byte[] buffer = new byte[8192];
                ZipEntry entry;
                while ((entry = zis.getNextEntry()) != null) {
                    if (entry.isDirectory()) {
                        zis.closeEntry();
                        continue;
                    }
                    File outFile = new File(nextDir, entry.getName());
                    String outCanonical = outFile.getCanonicalPath();
                    if (!outCanonical.startsWith(nextCanonical + File.separator)) {
                        throw new Exception("Blocked unsafe zip entry: " + entry.getName());
                    }
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists()) {
                        parent.mkdirs();
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int count;
                        while ((count = zis.read(buffer)) != -1) {
                            fos.write(buffer, 0, count);
                        }
                    }
                    zis.closeEntry();
                }
            }
        } finally {
            if (conn != null) conn.disconnect();
        }

        File newIndex = new File(nextDir, "index.html");
        if (!newIndex.exists() || newIndex.length() == 0) {
            deleteRecursive(nextDir);
            throw new Exception("Downloaded OTA bundle is missing index.html");
        }

        // Atomic swap with rollback fallback
        deleteRecursive(oldDir);
        boolean hadActive = activeDir.exists();
        if (hadActive && !activeDir.renameTo(oldDir)) {
            deleteRecursive(activeDir);
            hadActive = false;
        }
        if (!nextDir.renameTo(activeDir)) {
            if (hadActive) oldDir.renameTo(activeDir);
            deleteRecursive(nextDir);
            throw new Exception("Failed to activate downloaded OTA bundle");
        }
        deleteRecursive(oldDir);

        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_WEB_HASH, webHash != null ? webHash : "")
            .putInt(KEY_BASE_APK_VERSION, getInstalledApkVersionCode(ctx))
            .apply();

        return activeDir.getAbsolutePath();
    }

    private static void deleteRecursive(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursive(child);
                }
            }
        }
        file.delete();
    }
}
