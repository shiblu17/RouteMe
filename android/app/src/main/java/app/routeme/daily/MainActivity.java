package app.routeme.daily;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(RouteMeAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        AlarmReceiver.ensureChannel(this);

        // Load latest silently synced OTA web bundle if present and compatible with this APK
        String otaPath = OtaUpdateManager.getActiveBundlePath(this);
        if (otaPath != null && getBridge() != null) {
            getBridge().setServerBasePath(otaPath);
        }
    }
}
