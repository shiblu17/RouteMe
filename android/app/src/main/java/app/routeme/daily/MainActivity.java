package app.routeme.daily;

import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static volatile boolean focusLockActive = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RouteMeAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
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

        // Apply IME + system bar insets properly under Edge-to-Edge so the keyboard never covers inputs
        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, insets) -> {
                Insets systemAndIme = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime()
                );
                v.setPadding(
                    systemAndIme.left,
                    systemAndIme.top,
                    systemAndIme.right,
                    systemAndIme.bottom
                );
                return insets;
            });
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
