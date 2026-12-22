package az.igor.bar;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.plugin.WebView;

public class MainActivity extends BridgeActivity {
    private static boolean started; // папку выбираем один раз за жизнь процесса

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(IgorPlugin.class);
        long code = 0;
        try { code = getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode(); } catch (Exception e) { /* останется код из APK */ }
        if (!started) Updater.prepare(this, code);
        started = true;
        // Capacitor сам читает отсюда папку со страницами; пусто значит страницы из APK
        String web = Updater.path(this);
        getSharedPreferences(WebView.WEBVIEW_PREFS_NAME, MODE_PRIVATE).edit().putString(WebView.CAP_SERVER_PATH, web == null ? "" : web).commit();
        super.onCreate(state);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (bridge != null && bridge.getWebView().canGoBack()) bridge.getWebView().goBack();
                else moveTaskToBack(true);
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }
}
