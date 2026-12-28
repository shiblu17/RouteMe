package app.routeme.daily;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.view.View;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(
    name = "RouteMeAlarm",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }),
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO })
    }
)
public class RouteMeAlarmPlugin extends Plugin {

    private int previousInterruptionFilter = -1;
    private boolean didEnableDnd = false;
    private boolean didPinScreen = false;

    @PluginMethod
    public void scheduleAlarm(PluginCall call) {
        String id = call.getString("id");
        String label = call.getString("label", "RouteMe Alarm");
        String time = call.getString("time");
        String challenge = call.getString("challengeType", "math");
        String ringtone = call.getString("ringtone", "classic");
        String repeatDays = call.getString("repeatDays", "");
        String volumeMode = call.getString("volumeMode", "max");

        if (id == null || time == null) {
            call.reject("Missing id or time");
            return;
        }

        try {
            AlarmReceiver.scheduleNext(getContext(), id, label, time, challenge, ringtone, repeatDays, volumeMode);
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to schedule alarm: " + e.getMessage());
        }
    }

    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        String id = call.getString("id");
        if (id != null) {
            AlarmReceiver.cancel(getContext(), id);
        }
        call.resolve();
    }

    @PluginMethod
    public void stopRinging(PluginCall call) {
        AlarmReceiver.stopRinging(getContext());
        call.resolve();
    }

    @PluginMethod
    public void testNativeAlarm(PluginCall call) {
        String id = call.getString("id", "test-alarm");
        String label = call.getString("label", "Test Alarm");
        String time = call.getString("time", "");
        String challenge = call.getString("challengeType", "math");
        String ringtone = call.getString("ringtone", "classic");
        String volumeMode = call.getString("volumeMode", "max");
        AlarmReceiver.startRinging(getContext(), id, label, time, challenge, ringtone, volumeMode);
        call.resolve();
    }

    @PluginMethod
    public void getActiveAlarm(PluginCall call) {
        JSObject ret = new JSObject();
        if (AlarmReceiver.isRinging()) {
            ret.put("active", true);
            ret.put("id", AlarmReceiver.getCurrentRingingId());
            ret.put("label", AlarmReceiver.getCurrentRingingLabel());
            ret.put("time", AlarmReceiver.getCurrentRingingTime());
            ret.put("challengeType", AlarmReceiver.getCurrentRingingChallenge());
            ret.put("ringtone", AlarmReceiver.getCurrentRingingRingtone());
        } else {
            ret.put("active", false);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void getPermissionStatus(PluginCall call) {
        Context ctx = getContext();
        boolean notificationsGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            notificationsGranted = ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED;
        }

        boolean exactAlarmGranted = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            exactAlarmGranted = am != null && am.canScheduleExactAlarms();
        }

        JSObject ret = new JSObject();
        ret.put("notifications", notificationsGranted);
        ret.put("exactAlarm", exactAlarmGranted);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestAlarmPermissions(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean granted = ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED;
            if (!granted) {
                requestPermissionForAlias("notifications", call, "notificationsCallback");
                return;
            }
        }

        openExactAlarmSettingsIfNeeded(ctx);
        call.resolve();
    }

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        JSObject ret = new JSObject();
        Context ctx = getContext();
        try {
            PackageInfo info = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            ret.put("versionCode", (int) code);
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0");
        } catch (Exception e) {
            ret.put("versionCode", 1);
            ret.put("versionName", "1.0");
        }
        ret.put("webHash", OtaUpdateManager.getActiveWebHash(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void applyOtaUpdate(PluginCall call) {
        String bundleUrl = call.getString("bundleUrl");
        String webHash = call.getString("webHash", "");
        if (bundleUrl == null || bundleUrl.isEmpty()) {
            call.reject("Missing bundleUrl");
            return;
        }

        Context ctx = getContext();
        new Thread(() -> {
            try {
                String activePath = OtaUpdateManager.downloadAndApply(ctx, bundleUrl, webHash);
                getActivity().runOnUiThread(() -> {
                    JSObject ret = new JSObject();
                    ret.put("ok", true);
                    ret.put("webHash", webHash);
                    ret.put("applied", true);
                    call.resolve(ret);
                    // Switch Capacitor WebView to the newly downloaded offline bundle
                    if (getBridge() != null) {
                        getBridge().setServerBasePath(activePath);
                    }
                });
            } catch (Exception e) {
                call.reject("OTA sync failed: " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void getDndStatus(PluginCall call) {
        JSObject ret = new JSObject();
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        boolean granted = nm != null && nm.isNotificationPolicyAccessGranted();
        boolean active = granted && nm.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL;
        ret.put("granted", granted);
        ret.put("active", active);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestDndPermission(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void updateHomeWidget(PluginCall call) {
        String tasksText = call.getString("tasksText", "Tasks: 0 / 0");
        String focusText = call.getString("focusText", "Focus today: 0m");
        String alarmText = call.getString("alarmText", "No Alarm");
        try {
            RouteMeWidgetProvider.saveAndRefresh(getContext(), tasksText, focusText, alarmText);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void setNightlyReminder(PluginCall call) {
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        int hour = call.getInt("hour", 22);
        int minute = call.getInt("minute", 0);
        try {
            if (enabled) {
                ReminderReceiver.scheduleDaily(getContext(), hour, minute);
            } else {
                ReminderReceiver.cancel(getContext());
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void requestMicPermission(PluginCall call) {
        Context ctx = getContext();
        boolean granted = ContextCompat.checkSelfPermission(
            ctx,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED;
        if (granted) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("microphone", call, "microphoneCallback");
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Context ctx = getContext();
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void startVoiceInput(PluginCall call) {
        Context ctx = getContext();
        boolean granted = ContextCompat.checkSelfPermission(
            ctx,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED;

        if (!granted) {
            requestPermissionForAlias("microphone", call, "voicePermissionCallback");
            return;
        }

        launchSpeechIntent(call);
    }

    private void launchSpeechIntent(PluginCall call) {
        String lang = call.getString("lang", "bn-BD");
        String prompt = call.getString("prompt", "Speak your task...");
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, prompt);
            startActivityForResult(call, intent, "voiceResultCallback");
        } catch (Exception e) {
            call.reject("Voice input unavailable: " + e.getMessage());
        }
    }

    @PermissionCallback
    private void voicePermissionCallback(PluginCall call) {
        Context ctx = getContext();
        boolean granted = ContextCompat.checkSelfPermission(
            ctx,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED;
        if (granted) {
            launchSpeechIntent(call);
        } else {
            try {
                Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + ctx.getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {}
            call.reject("Microphone permission denied");
        }
    }

    @ActivityCallback
    private void voiceResultCallback(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
            ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (matches != null && !matches.isEmpty()) {
                ret.put("transcript", matches.get(0));
                call.resolve(ret);
                return;
            }
        }
        ret.put("transcript", "");
        call.resolve(ret);
    }

    @PermissionCallback
    private void microphoneCallback(PluginCall call) {
        Context ctx = getContext();
        boolean granted = ContextCompat.checkSelfPermission(
            ctx,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED;
        if (!granted) {
            // Take user directly to App Permissions settings to turn Microphone ON
            try {
                Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + ctx.getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {}
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void setFocusMode(PluginCall call) {
        boolean active = Boolean.TRUE.equals(call.getBoolean("active", false));
        boolean enableDnd = Boolean.TRUE.equals(call.getBoolean("enableDnd", false));
        boolean pinScreen = Boolean.TRUE.equals(call.getBoolean("pinScreen", false));

        getActivity().runOnUiThread(() -> {
            MainActivity.focusLockActive = active;

            // Keep screen awake + immersive fullscreen (hide status & nav bars) during Strict Focus
            try {
                View decorView = getActivity().getWindow().getDecorView();
                if (active) {
                    getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    decorView.setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    );
                } else {
                    getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    decorView.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
                }
            } catch (Exception ignored) {}

            // Auto Do Not Disturb (silence notifications & pop-ups)
            try {
                NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                    if (active && enableDnd) {
                        if (!didEnableDnd) {
                            previousInterruptionFilter = nm.getCurrentInterruptionFilter();
                            didEnableDnd = true;
                        }
                        nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
                    } else if (!active && didEnableDnd) {
                        int restore = previousInterruptionFilter >= 0
                            ? previousInterruptionFilter
                            : NotificationManager.INTERRUPTION_FILTER_ALL;
                        nm.setInterruptionFilter(restore);
                        didEnableDnd = false;
                        previousInterruptionFilter = -1;
                    }
                }
            } catch (Exception ignored) {}

            // Android Screen Pinning (App Lock Task)
            try {
                if (active && pinScreen && !didPinScreen) {
                    getActivity().startLockTask();
                    didPinScreen = true;
                } else if (!active && didPinScreen) {
                    getActivity().stopLockTask();
                    didPinScreen = false;
                }
            } catch (Exception ignored) {
                didPinScreen = false;
            }

            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("dndActive", didEnableDnd);
            ret.put("pinned", didPinScreen);
            call.resolve(ret);
        });
    }

    private void openExactAlarmSettingsIfNeeded(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am != null && !am.canScheduleExactAlarms()) {
                try {
                    Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                    i.setData(Uri.parse("package:" + ctx.getPackageName()));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(i);
                } catch (Exception ignored) {}
            }
        }
    }

    private static final String LIVE_CHANNEL_ID = "routeme_live_channel";
    private static final int LIVE_NOTIFICATION_ID = 9105;
    public static final String EXTRA_OPEN_TAB = "routeme_open_tab";
    private static String pendingLaunchTab = null;

    private void ensureLiveChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                LIVE_CHANNEL_ID,
                "RouteMe Live Status",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Ongoing next class, task, or focus status");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
    }

    @PluginMethod
    public void showLiveNotification(PluginCall call) {
        String title = call.getString("title", "RouteMe");
        String body = call.getString("body", "");
        boolean ongoing = Boolean.TRUE.equals(call.getBoolean("ongoing", true));
        Context ctx = getContext();
        ensureLiveChannel(ctx);

        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) {
                call.resolve();
                return;
            }
            Intent openIntent = new Intent(ctx, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                ctx,
                9105,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, LIVE_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_menu_recent_history)
                .setContentTitle(title)
                .setContentText(body)
                .setOngoing(ongoing)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setContentIntent(pi);
            nm.notify(LIVE_NOTIFICATION_ID, builder.build());
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void clearLiveNotification(PluginCall call) {
        try {
            NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(LIVE_NOTIFICATION_ID);
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void consumeLaunchTab(PluginCall call) {
        String tab = pendingLaunchTab;
        if (tab == null && getActivity() != null && getActivity().getIntent() != null) {
            Intent intent = getActivity().getIntent();
            if (intent.hasExtra(EXTRA_OPEN_TAB)) {
                tab = intent.getStringExtra(EXTRA_OPEN_TAB);
                intent.removeExtra(EXTRA_OPEN_TAB);
            }
        }
        pendingLaunchTab = null;
        JSObject ret = new JSObject();
        ret.put("tab", tab != null ? tab : "");
        call.resolve(ret);
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent != null && intent.hasExtra(EXTRA_OPEN_TAB)) {
            pendingLaunchTab = intent.getStringExtra(EXTRA_OPEN_TAB);
            intent.removeExtra(EXTRA_OPEN_TAB);
        }
        if (intent != null && intent.hasExtra(AlarmReceiver.EXTRA_ALARM_ID)) {
            JSObject data = new JSObject();
            data.put("id", intent.getStringExtra(AlarmReceiver.EXTRA_ALARM_ID));
            data.put("label", intent.getStringExtra(AlarmReceiver.EXTRA_LABEL));
            data.put("time", intent.getStringExtra(AlarmReceiver.EXTRA_TIME));
            data.put("challengeType", intent.getStringExtra(AlarmReceiver.EXTRA_CHALLENGE));
            data.put("ringtone", intent.getStringExtra(AlarmReceiver.EXTRA_RINGTONE));
            notifyListeners("alarmTriggered", data, true);
        }
    }

    @PermissionCallback
    private void notificationsCallback(PluginCall call) {
        openExactAlarmSettingsIfNeeded(getContext());
        call.resolve();
    }
}
