package app.routeme.daily;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    public static volatile boolean focusLockActive = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RouteMeAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        AlarmReceiver.ensureChannel(this);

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
