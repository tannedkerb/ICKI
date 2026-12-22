package az.igor.bar;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Пару раз в день сверяет избранное с каталогом на сайте и пишет, если подешевело. */
public class PriceWorker extends Worker {
    private static final String URL_CATALOG = "https://tannedkerb.github.io/ICKI/data/catalog.json";

    public PriceWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        SharedPreferences sp = c.getSharedPreferences("igor", Context.MODE_PRIVATE);
        try {
            String before = sp.getString("watch", "[]");
            JSONArray watch = new JSONArray(before);
            if (watch.length() == 0 || !sp.getBoolean("on", false)) return Result.success();
            HttpURLConnection h = (HttpURLConnection) new URL(URL_CATALOG).openConnection();
            h.setConnectTimeout(20000);
            h.setReadTimeout(60000);
            String tag = sp.getString("etag", null);
            if (tag != null) h.setRequestProperty("If-None-Match", tag);
            int code = h.getResponseCode();
            if (code == 304) return Result.success();
            if (code != 200) return Result.retry();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = h.getInputStream()) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            }
            JSONArray ps = new JSONObject(out.toString("UTF-8")).getJSONArray("products");
            HashMap<String, JSONObject> by = new HashMap<>();
            for (int i = 0; i < ps.length(); i++) {
                JSONObject p = ps.getJSONObject(i);
                JSONArray x = p.optJSONArray("x");
                for (int j = 0; x != null && j < x.length(); j++) by.putIfAbsent(x.getString(j), p);
                by.put(p.getString("id"), p);
            }
            for (int i = 0; i < watch.length(); i++) {
                JSONObject w = watch.getJSONObject(i), p = by.get(w.getString("id"));
                if (p == null) continue;
                double was = w.getDouble("min"), now = p.getDouble("min");
                double want = w.optDouble("want", 0);
                String id = p.getString("id");
                if (want > 0) { // ждём конкретную цену, мелочи не пишем
                    if (now <= want && was > want) Notes.show(c, "prices", "Цены избранного", id.hashCode(), "Дождались: " + p.getString("n"), "Теперь от " + money(now) + ", а ждали " + money(want) + ".", "p=" + id);
                } else if (now < was * 0.97) {
                    Notes.show(c, "prices", "Цены избранного", id.hashCode(), p.getString("n") + " дешевле",
                        "Было от " + money(was) + ", теперь от " + money(now) + ".", "p=" + id);
                }
                w.put("min", now);
            }
            // пока качали, приложение могло записать новый список: его не затираем
            if (before.equals(sp.getString("watch", "[]"))) sp.edit().putString("watch", watch.toString()).putString("etag", h.getHeaderField("ETag")).apply();
            return Result.success();
        } catch (Exception e) {
            return getRunAttemptCount() < 3 ? Result.retry() : Result.success();
        }
    }

    private static String money(double v) {
        return (v == Math.rint(v) ? String.valueOf((long) v) : String.format(Locale.US, "%.2f", v).replace('.', ',')) + " ₼";
    }
}
