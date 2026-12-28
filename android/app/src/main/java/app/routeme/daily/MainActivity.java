package app.routeme.daily;

import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static volatile boolean focusLockActive = false;

    private void restoreKeyboardAndWebView() {
        try {
            WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
            getWindow().setSoftInputMode(
                WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                    | WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN
            );

            // Clear any stale fullscreen/immersive flags left over after Focus Mode or Alarm lockscreen
            if (!focusLockActive) {
                View decor = getWindow().getDecorView();
                decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
            }

            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView webView = getBridge().getWebView();
                webView.setFocusable(true);
                webView.setFocusableInTouchMode(true);
                if (!webView.hasFocus()) {
                    webView.requestFocus(View.FOCUS_DOWN);
                }
                // Restart stale InputMethodManager connection after long background/lock periods
                InputMethodManager imm =
                    (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null && !imm.isAcceptingText()) {
                    imm.restartInput(webView);
                }
            }
        } catch (Exception ignored) {}
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RouteMeAlarmPlugin.class);
        super.onCreate(savedInstanceState);

        restoreKeyboardAndWebView();
        AlarmReceiver.ensureChannel(this);

        // Block hardware/gesture Back button completely while Strict Focus Lock is active
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (focusLockActive) {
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

    @Override
    public void onResume() {
        super.onResume();
        restoreKeyboardAndWebView();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            restoreKeyboardAndWebView();
        }
    }
}
