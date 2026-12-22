package az.igor.bar;

import android.Manifest;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "Igor", permissions = @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class IgorPlugin extends Plugin {
    private static final int KEEP = 4; // столько копий храним
    private static final String DIR = "Download/Igor/";

    private SharedPreferences prefs() { return getContext().getSharedPreferences("igor", Context.MODE_PRIVATE); }

    @PluginMethod
    public void info(PluginCall call) {
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            call.resolve(new JSObject().put("code", p.getLongVersionCode()).put("name", p.versionName)
                .put("web", Updater.now(getContext()).isEmpty() ? Updater.own(getContext()) : Updater.now(getContext())));
        } catch (Exception e) { call.reject("info", e); }
    }

    @PluginMethod
    public void booted(PluginCall call) { Updater.booted(getContext()); call.resolve(); }

    @PluginMethod
    public void update(PluginCall call) {
        new Thread(() -> {
            try {
                long code = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).getLongVersionCode();
                call.resolve(new JSObject().put("ready", Updater.update(getContext(), code)));
            } catch (Exception e) { call.reject("update " + e.getMessage(), e); }
        }).start();
    }

    /** Цвет под строкой состояния и цвет значков на ней. */
    @PluginMethod
    public void paint(PluginCall call) {
        int bg;
        try { bg = Color.parseColor(call.getString("bg", "#0d1210")); } catch (IllegalArgumentException e) { call.reject("bg"); return; }
        boolean light = call.getBoolean("light", false);
        getActivity().runOnUiThread(() -> {
            Window w = getActivity().getWindow();
            w.getDecorView().setBackgroundColor(bg);
            getBridge().getWebView().setBackgroundColor(bg);
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
            c.setAppearanceLightStatusBars(light);
            c.setAppearanceLightNavigationBars(light);
            call.resolve();
        });
    }

    @PluginMethod
    public void widget(PluginCall call) {
        prefs().edit().putString("jokes", call.getString("jokes", "[]")).putString("sub", call.getString("sub", "")).apply();
        IgorWidget.refresh(getContext());
        call.resolve();
    }

    @PluginMethod
    public void launch(PluginCall call) {
        Intent i = getActivity().getIntent();
        String open = i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getStringExtra("open");
        if (open != null) i.removeExtra("open");
        call.resolve(new JSObject().put("open", open == null ? "" : open));
    }

    @PluginMethod
    public void askNotify(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notify") == PermissionState.GRANTED) call.resolve(new JSObject().put("granted", true));
        else requestPermissionForAlias("notify", call, "notifyDone");
    }

    @PermissionCallback
    private void notifyDone(PluginCall call) {
        call.resolve(new JSObject().put("granted", getPermissionState("notify") == PermissionState.GRANTED));
    }

    @PluginMethod
    public void notify(PluginCall call) {
        Notes.show(getContext(), "orders", "Заказы гостей", (int) (System.currentTimeMillis() % 100000), call.getString("title", "Игорь"), call.getString("text", ""), "orders");
        call.resolve();
    }

    /** Весь список напоминаний на две недели вперёд, прошлый забываем. */
    @PluginMethod
    public void notes(PluginCall call) {
        NoteAlarm.run(getContext(), call.getString("json", "[]"));
        call.resolve();
    }

    @PluginMethod
    public void watch(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        String json = call.getString("json", "[]");
        prefs().edit().putString("watch", json).putBoolean("on", on).apply();
        WorkManager wm = WorkManager.getInstance(getContext());
        if (!on || "[]".equals(json)) wm.cancelUniqueWork("prices");
        else wm.enqueueUniquePeriodicWork("prices", ExistingPeriodicWorkPolicy.KEEP, new PeriodicWorkRequest.Builder(PriceWorker.class, 8, TimeUnit.HOURS)
            .setInitialDelay(4, TimeUnit.HOURS)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build());
        call.resolve();
    }

    @PluginMethod
    public void checkNow(PluginCall call) {
        prefs().edit().remove("etag").apply();
        WorkManager.getInstance(getContext()).enqueue(new OneTimeWorkRequest.Builder(PriceWorker.class).build());
        call.resolve();
    }

    @PluginMethod
    public void share(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, call.getString("text", "")).putExtra(Intent.EXTRA_SUBJECT, call.getString("title", ""));
        getActivity().startActivity(Intent.createChooser(i, null));
        call.resolve();
    }

    @PluginMethod
    public void scan(PluginCall call) {
        GmsBarcodeScannerOptions o = new GmsBarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E, Barcode.FORMAT_QR_CODE).enableAutoZoom().build();
        GmsBarcodeScanning.getClient(getActivity(), o).startScan()
            .addOnSuccessListener(b -> call.resolve(new JSObject().put("code", b.getRawValue())))
            .addOnCanceledListener(() -> call.resolve(new JSObject().put("code", "")))
            .addOnFailureListener(e -> call.reject("scan", e));
    }

    /** Копия в Загрузки/Igor; лишние старые удаляем, только свои. */
    @PluginMethod
    public void backup(PluginCall call) {
        String name = call.getString("name", ""), text = call.getString("text", "");
        if (!name.matches("igor-[0-9-]{10}\\.json") || text.isEmpty()) { call.reject("name"); return; }
        Uri all = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        String[] cols = { MediaStore.Downloads._ID, MediaStore.Downloads.DISPLAY_NAME };
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
            v.put(MediaStore.Downloads.RELATIVE_PATH, DIR);
            Uri u = getContext().getContentResolver().insert(all, v);
            try (OutputStream out = getContext().getContentResolver().openOutputStream(u)) { out.write(text.getBytes(StandardCharsets.UTF_8)); }
            try (Cursor c = getContext().getContentResolver().query(all, cols, MediaStore.Downloads.RELATIVE_PATH + "=? AND " + MediaStore.Downloads.OWNER_PACKAGE_NAME + "=?",
                new String[] { DIR, getContext().getPackageName() }, MediaStore.Downloads.DATE_ADDED + " DESC, " + MediaStore.Downloads._ID + " DESC")) {
                for (int n = 0; c != null && c.moveToNext(); n++) {
                    if (n >= KEEP && c.getString(1).startsWith("igor-")) getContext().getContentResolver().delete(ContentUris.withAppendedId(all, c.getLong(0)), null, null);
                }
            }
            call.resolve();
        } catch (Exception e) { call.reject("backup", e); }
    }
}
