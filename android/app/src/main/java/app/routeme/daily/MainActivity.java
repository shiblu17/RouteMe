package app.routeme.daily;

import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static volatile boolean focusLockActive = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RouteMeAlarmPlugin.class);
        super.onCreate(savedInstanceState);

        // Let Android handle system bars & soft keyboard resize cleanly ONCE (no Edge-to-Edge double IME padding!)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setSoftInputMode(
            WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                | WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN
        );

        AlarmReceiver.ensureChannel(this);

        // Ensure WebView reliably receives focus & soft keyboard events on all Android versions
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);
        }

        // Block hardware/gesture Back button completely while Strict Focus Lock is active
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (focusLockActive) {
                    // Swallow back press during locked Pomodoro focus session
                    return;
                }
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });

        // Load latest silently synced OTA web bundle if present and compatible with this APK
        String otaPath = OtaUpdateManager.getActiveBundlePath(this);
        if (otaPath != null && getBridge() != null) {
            getBridge().setServerBasePath(otaPath);
        }
    }
}
