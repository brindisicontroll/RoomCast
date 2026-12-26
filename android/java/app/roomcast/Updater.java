package app.roomcast;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Aggiornamenti dai rilasci di GitHub. Android accetta solo APK firmati con la stessa chiave. */
final class Updater {
    private static final List<String> LEVELS = Arrays.asList("feature", "fix", "hotfix", "breaking");

    private static byte[] get(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(60000);
        c.setRequestProperty("User-Agent", "RoomCast");
        if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
        try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) {
                out.write(buffer, 0, n);
                if (out.size() > 80_000_000) throw new IOException("file troppo grande");
            }
            return out.toByteArray();
        }
    }

    private static long number(String version) {
        Matcher m = Pattern.compile("v?(\\d+)\\.(\\d+)\\.(\\d+)").matcher(version);
        return m.lookingAt() ? Long.parseLong(m.group(1)) * 1_000_000 + Long.parseLong(m.group(2)) * 1_000 + Long.parseLong(m.group(3)) : 0;
    }

    private static boolean asking;
    private static String postponed = "";

    static void check(Activity activity) {
        if (Build_.REPOSITORY.isEmpty() || asking) return;
        new Thread(() -> {
            try {
                JSONArray releases = new JSONArray(new String(get("https://api.github.com/repos/" + Build_.REPOSITORY + "/releases?per_page=30"), "UTF-8"));
                JSONObject latest = null;
                int level = -1;
                for (int i = 0; i < releases.length(); i++) {
                    JSONObject r = releases.getJSONObject(i);
                    long v = number(r.getString("tag_name"));
                    if (r.getBoolean("draft") || r.getBoolean("prerelease") || v <= number(Build_.VERSION)) continue;
                    Matcher m = Pattern.compile("roomcast:level=(\\w+)").matcher(r.optString("body"));
                    int found = m.find() ? LEVELS.indexOf(m.group(1)) : -1;
                    level = Math.max(level, found < 0 ? 1 : found);
                    if (latest == null || v > number(latest.getString("tag_name"))) latest = r;
                }
                if (latest == null) return;
                JSONObject release = latest;
                int severity = level;
                activity.runOnUiThread(() -> ask(activity, release, severity));
            } catch (Exception ignored) {
                // senza internet si riprova alla prossima apertura
            }
        }).start();
    }

    /** Solo le novità, nella lingua del telefono: niente titoli Markdown né tabella dei file. */
    private static String notes(String body) {
        boolean italian = java.util.Locale.getDefault().getLanguage().equals("it");
        Matcher part = Pattern.compile("(?s)<!-- roomcast:" + (italian ? "it" : "en") + " -->(.*?)(?=<!-- roomcast:|$)").matcher(body);
        if (part.find()) body = part.group(1);
        String text = body.replaceAll("(?s)<!--.*?-->", "").replace("\r", "").split("\n## Download")[0];
        String title = italian ? "Novità\n" : "What's new\n";
        for (String section : ("\n" + text).split("\n### "))
            if (section.startsWith(title)) text = section.substring(title.length());
        return text.replaceAll("(?m)^#+\\s*|[`*]", "").trim();
    }

    private static void ask(Activity activity, JSONObject release, int level) {
        if (activity.isFinishing()) return;
        int[] titles = {R.string.level_feature, R.string.level_fix, R.string.level_hotfix, R.string.level_breaking};
        String version = release.optString("tag_name").replaceFirst("^v", "");
        boolean mandatory = level >= 2;   // hotfix e breaking
        if (asking || (!mandatory && version.equals(postponed))) return;
        asking = true;
        AlertDialog.Builder b = new AlertDialog.Builder(activity)
                .setTitle(activity.getString(titles[level]) + " · " + version)
                .setMessage(notes(release.optString("body")))
                .setPositiveButton(R.string.update, (d, w) -> install(activity, release))
                .setCancelable(false)
                .setOnDismissListener(d -> asking = false);
        if (!mandatory) b.setNegativeButton(R.string.later, (d, w) -> postponed = version);
        b.show();
    }

    private static String asset(JSONObject release, String name) {
        JSONArray assets = release.optJSONArray("assets");
        for (int i = 0; assets != null && i < assets.length(); i++) {
            JSONObject a = assets.optJSONObject(i);
            if (name.equals(a.optString("name"))) return a.optString("browser_download_url");
        }
        return "";
    }

    private static void install(Activity activity, JSONObject release) {
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            Toast.makeText(activity, R.string.allow_install, Toast.LENGTH_LONG).show();
            activity.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    android.net.Uri.parse("package:" + activity.getPackageName())));
            return;
        }
        Toast.makeText(activity, R.string.downloading, Toast.LENGTH_LONG).show();
        new Thread(() -> {
            try {
                String prefix = "https://github.com/" + Build_.REPOSITORY + "/releases/download/";
                String apk = asset(release, "RoomCast.apk"), sums = asset(release, "SHA256SUMS.txt");
                if (!apk.regionMatches(true, 0, prefix, 0, prefix.length()) || !sums.regionMatches(true, 0, prefix, 0, prefix.length())) throw new IOException("rilascio incompleto");
                byte[] data = get(apk);
                StringBuilder hash = new StringBuilder();
                for (byte x : MessageDigest.getInstance("SHA-256").digest(data)) hash.append(String.format("%02x", x));
                if (!new String(get(sums), "UTF-8").contains(hash + "  RoomCast.apk")) throw new IOException("file non valido");
                PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
                int id = installer.createSession(new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL));
                try (PackageInstaller.Session session = installer.openSession(id)) {
                    try (OutputStream out = session.openWrite("RoomCast.apk", 0, data.length)) {
                        out.write(data);
                        session.fsync(out);
                    }
                    int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    session.commit(PendingIntent.getBroadcast(activity, id, new Intent(activity, InstallReceiver.class), flags).getIntentSender());
                }
            } catch (Exception e) {
                activity.runOnUiThread(() -> Toast.makeText(activity, R.string.update_failed, Toast.LENGTH_LONG).show());
            }
        }).start();
    }
}
