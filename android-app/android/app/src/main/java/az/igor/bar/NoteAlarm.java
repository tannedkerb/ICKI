package az.igor.bar;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Игорь пишет первым: приложение заранее отдаёт список напоминаний, будильник показывает их вовремя, даже без интернета. */
public class NoteAlarm extends BroadcastReceiver {
    private static final long LATE = 3 * 3600000L; // телефон был выключен: совсем старое не показываем

    /** Сработал будильник, включился телефон или обновилось приложение. */
    @Override
    public void onReceive(Context c, Intent i) { run(c, null); }

    /** json: новый список вместо старого; null: показать, что подошло, и поставить следующий будильник. */
    static synchronized void run(Context c, String json) {
        SharedPreferences sp = c.getSharedPreferences("igor", Context.MODE_PRIVATE);
        JSONArray left = new JSONArray();
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        try {
            JSONArray all = new JSONArray(json == null ? sp.getString("notes", "[]") : json);
            for (int i = 0; i < all.length(); i++) {
                JSONObject n = all.getJSONObject(i);
                long at = n.getLong("at");
                if (at > now + 1000) {
                    left.put(n);
                    next = Math.min(next, at);
                } else if (now - at < LATE) {
                    boolean cold = "cold".equals(n.optString("ch"));
                    Notes.show(c, cold ? "cold" : "igor", cold ? "Морозилка" : "Игорь пишет", n.getString("id").hashCode(), n.getString("title"), n.getString("text"), n.optString("open"));
                }
            }
        } catch (JSONException e) { /* список испорчен: приложение при запуске запишет новый */ }
        sp.edit().putString("notes", left.toString()).commit();
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(c, 0, new Intent(c, NoteAlarm.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.cancel(pi);
        if (next == Long.MAX_VALUE) return;
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, pi);
    }
}
