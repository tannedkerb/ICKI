package az.igor.bar;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Iterator;
import org.json.JSONObject;

/** Обновляет страницы приложения с сайта. Не запустилось два раза подряд: возвращаемся к тому, что было в APK. */
final class Updater {
    private static final String SITE = "https://tannedkerb.github.io/ICKI/";
    private static final int MAX = 20 * 1024 * 1024;

    private static SharedPreferences sp(Context c) { return c.getSharedPreferences("igor-ota", Context.MODE_PRIVATE); }

    private static File dir(Context c, String v) { return new File(new File(c.getFilesDir(), "ota"), v); }

    /** До запуска WebView: какую папку показывать. */
    static void prepare(Context c, long code) {
        SharedPreferences p = sp(c);
        SharedPreferences.Editor e = p.edit();
        String now = p.getString("now", "");
        if (p.getLong("code", 0) != code) { // поставили новый APK, в нём код новее
            e.putLong("code", code).remove("next").remove("bad");
            now = "";
        } else if (!now.isEmpty() && p.getInt("tries", 0) >= 2) {
            e.putString("bad", now);
            now = "";
        }
        String next = p.getLong("code", 0) == code ? p.getString("next", "") : "";
        if (!next.isEmpty()) {
            now = next;
            e.remove("next").putInt("tries", 0);
        }
        if (!now.isEmpty() && !new File(dir(c, now), "index.html").isFile()) now = "";
        if (!now.isEmpty()) e.putInt("tries", (next.isEmpty() ? p.getInt("tries", 0) : 0) + 1);
        e.putString("now", now).commit();
        File[] all = new File(c.getFilesDir(), "ota").listFiles();
        if (all != null) for (File f : all) if (!f.getName().equals(now)) wipe(f);
    }

    static String now(Context c) { return sp(c).getString("now", ""); }

    static String path(Context c) { String v = now(c); return v.isEmpty() ? null : dir(c, v).getAbsolutePath(); }

    static void booted(Context c) { sp(c).edit().putInt("tries", 0).apply(); }

    /** true, если скачали новую версию. */
    static synchronized boolean update(Context c, long code) throws Exception {
        JSONObject b = new JSONObject(new String(get(SITE + "app/bundle.json"), "UTF-8"));
        String v = b.getString("v");
        SharedPreferences p = sp(c);
        if (!v.matches("[0-9a-f]{12}") || b.getInt("need") > code) return false;
        if (v.equals(p.getString("now", "")) || v.equals(p.getString("next", "")) || v.equals(p.getString("bad", "")) || v.equals(own(c))) return false;
        File to = dir(c, v), tmp = dir(c, v + ".tmp");
        wipe(tmp);
        JSONObject files = b.getJSONObject("files");
        for (Iterator<String> it = files.keys(); it.hasNext(); ) {
            String name = it.next();
            if (!name.matches("[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*\\.[a-z0-9]+")) throw new IOException(name);
            byte[] data = get(SITE + name + "?v=" + v);
            if (!hex(MessageDigest.getInstance("SHA-256").digest(data)).equals(files.getString(name))) throw new IOException("hash " + name);
            write(new File(tmp, name), data);
        }
        if (!files.has("index.html")) throw new IOException("index");
        try (InputStream in = c.getAssets().open("public/data/catalog.json")) { write(new File(tmp, "data/catalog.json"), all(in)); }
        wipe(to);
        if (!tmp.renameTo(to)) throw new IOException("rename");
        p.edit().putString("next", v).commit();
        return true;
    }

    /** Версия страниц внутри APK. */
    static String own(Context c) {
        try (InputStream in = c.getAssets().open("public/web-version.txt")) { return new String(all(in), "UTF-8").trim(); } catch (IOException e) { return ""; }
    }

    private static byte[] get(String url) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(20000);
        h.setReadTimeout(60000);
        h.setUseCaches(false);
        try {
            if (h.getResponseCode() != 200) throw new IOException(url + " " + h.getResponseCode());
            try (InputStream in = h.getInputStream()) { return all(in); }
        } finally { h.disconnect(); }
    }

    private static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) { out.write(b, 0, n); if (out.size() > MAX) throw new IOException("size"); }
        return out.toByteArray();
    }

    private static void write(File f, byte[] data) throws IOException {
        File d = f.getParentFile();
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException(d.getPath());
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(data); }
    }

    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    private static void wipe(File f) {
        File[] in = f.listFiles();
        if (in != null) for (File x : in) wipe(x);
        f.delete();
    }
}
