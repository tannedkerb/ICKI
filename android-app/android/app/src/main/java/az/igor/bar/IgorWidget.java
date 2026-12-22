package az.igor.bar;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;

/** Игорь на рабочем столе: реплика меняется каждые четыре часа. */
public class IgorWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        SharedPreferences sp = c.getSharedPreferences("igor", Context.MODE_PRIVATE);
        String joke = "Открой меня хоть раз, и я начну шутить прямо тут.", sub = sp.getString("sub", "");
        try {
            JSONArray a = new JSONArray(sp.getString("jokes", "[]"));
            if (a.length() > 0) joke = a.getString((int) (System.currentTimeMillis() / 14400000L % a.length()));
        } catch (Exception e) { /* останется приглашение */ }
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        v.setTextViewText(R.id.joke, joke);
        v.setTextViewText(R.id.sub, sub);
        v.setViewVisibility(R.id.sub, sub.isEmpty() ? View.GONE : View.VISIBLE);
        v.setOnClickPendingIntent(R.id.box, PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, IgorWidget.class));
        if (ids.length > 0) new IgorWidget().onUpdate(c, m, ids);
    }
}
