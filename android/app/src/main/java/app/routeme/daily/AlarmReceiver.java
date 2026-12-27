package app.routeme.daily;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import androidx.core.app.NotificationCompat;
import java.util.Calendar;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import org.json.JSONObject;

public class AlarmReceiver extends BroadcastReceiver {

    public static final String CHANNEL_ID = "routeme_alarm_channel";
    public static final int NOTIFICATION_ID = 9001;
    private static final String PREFS_ALARMS = "routeme_native_alarms";

    public static final String EXTRA_ALARM_ID = "alarm_id";
    public static final String EXTRA_LABEL = "alarm_label";
    public static final String EXTRA_TIME = "alarm_time";
    public static final String EXTRA_CHALLENGE = "alarm_challenge";
    public static final String EXTRA_RINGTONE = "alarm_ringtone";
    public static final String EXTRA_REPEAT_DAYS = "alarm_repeat_days";
    public static final String EXTRA_VOLUME_MODE = "alarm_volume_mode";

    private static MediaPlayer mediaPlayer;
    private static Vibrator activeVibrator;
    private static Handler volumeHandler;
    private static Runnable volumeRunnable;
    private static float currentVolume = 1.0f;

    private static String currentRingingId = null;
    private static String currentRingingLabel = null;
    private static String currentRingingTime = null;
    private static String currentRingingChallenge = null;
    private static String currentRingingRingtone = null;

    public static boolean isRinging() {
        return currentRingingId != null;
    }

    public static String getCurrentRingingId() {
        return currentRingingId;
    }

    public static String getCurrentRingingLabel() {
        return currentRingingLabel;
    }

    public static String getCurrentRingingTime() {
        return currentRingingTime;
    }

    public static String getCurrentRingingChallenge() {
        return currentRingingChallenge;
    }

    public static String getCurrentRingingRingtone() {
        return currentRingingRingtone;
    }

    private static Set<Integer> parseRepeatDays(String repeatDaysCsv) {
        Set<Integer> set = new HashSet<>();
        if (repeatDaysCsv == null || repeatDaysCsv.trim().isEmpty()) return set;
        for (String part : repeatDaysCsv.split(",")) {
            try {
                int jsDay = Integer.parseInt(part.trim()); // 0=Sun..6=Sat
                if (jsDay >= 0 && jsDay <= 6) {
                    set.add(jsDay);
                }
            } catch (Exception ignored) {}
        }
        return set;
    }

    private static int calendarDayToJsDay(int calDay) {
        // Calendar.SUNDAY = 1 .. Calendar.SATURDAY = 7 -> JS 0..6
        return calDay - 1;
    }

    private static void saveAlarmToPrefs(
        Context context,
        String id,
        String label,
        String time,
        String challenge,
        String ringtone,
        String repeatDays,
        String volumeMode
    ) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("label", label != null ? label : "RouteMe Alarm");
            obj.put("time", time);
            obj.put("challenge", challenge != null ? challenge : "math");
            obj.put("ringtone", ringtone != null ? ringtone : "classic");
            obj.put("repeatDays", repeatDays != null ? repeatDays : "");
            obj.put("volumeMode", volumeMode != null ? volumeMode : "max");
            SharedPreferences prefs = context.getSharedPreferences(PREFS_ALARMS, Context.MODE_PRIVATE);
            prefs.edit().putString(id, obj.toString()).apply();
        } catch (Exception ignored) {}
    }

    private static void removeAlarmFromPrefs(Context context, String id) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_ALARMS, Context.MODE_PRIVATE);
            prefs.edit().remove(id).apply();
        } catch (Exception ignored) {}
    }

    public static void rescheduleAllFromPrefs(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_ALARMS, Context.MODE_PRIVATE);
            Map<String, ?> all = prefs.getAll();
            for (Object val : all.values()) {
                if (!(val instanceof String)) continue;
                JSONObject obj = new JSONObject((String) val);
                String id = obj.optString("id", "");
                String time = obj.optString("time", "");
                if (!id.isEmpty() && !time.isEmpty()) {
                    scheduleNext(
                        context,
                        id,
                        obj.optString("label", "RouteMe Alarm"),
                        time,
                        obj.optString("challenge", "math"),
                        obj.optString("ringtone", "classic"),
                        obj.optString("repeatDays", ""),
                        obj.optString("volumeMode", "max")
                    );
                }
            }
        } catch (Exception ignored) {}
    }

    private static Uri resolveRingtoneUri(Context context, String ringtoneKey) {
        if (ringtoneKey != null) {
            int rawRes = 0;
            switch (ringtoneKey) {
                case "rooster":
                    rawRes = R.raw.alarm_rooster;
                    break;
                case "ambulance":
                    rawRes = R.raw.alarm_ambulance;
                    break;
                case "police":
                    rawRes = R.raw.alarm_police;
                    break;
                case "train_horn":
                    rawRes = R.raw.alarm_train;
                    break;
                case "airhorn":
                    rawRes = R.raw.alarm_airhorn;
                    break;
                case "emergency":
                    rawRes = R.raw.alarm_emergency;
                    break;
                case "tornado":
                    rawRes = R.raw.alarm_tornado;
                    break;
                case "klaxon":
                    rawRes = R.raw.alarm_klaxon;
                    break;
                case "heavy_alarm":
                    rawRes = R.raw.alarm_heavy;
                    break;
                case "classic":
                    rawRes = R.raw.alarm_classic;
                    break;
                case "siren":
                    rawRes = R.raw.alarm_siren;
                    break;
                case "radar":
                    rawRes = R.raw.alarm_radar;
                    break;
                case "chime":
                    rawRes = R.raw.alarm_chime;
                    break;
                case "bell":
                    rawRes = R.raw.alarm_bell;
                    break;
                default:
                    rawRes = 0;
                    break;
            }
            if (rawRes != 0) {
                return Uri.parse("android.resource://" + context.getPackageName() + "/" + rawRes);
            }
        }
        Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (alarmUri == null) alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (alarmUri == null) alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return alarmUri;
    }

    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager == null) return;
            NotificationChannel existing = manager.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "RouteMe Alarms",
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("No-Snooze wake-up alarms");
                channel.setBypassDnd(true);
                channel.enableVibration(true);
                channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                channel.setSound(null, null); // Sound is played via MediaPlayer on ALARM stream
                manager.createNotificationChannel(channel);
            }
        }
    }

    public static void startRinging(
        Context context,
        String id,
        String label,
        String time,
        String challenge,
        String ringtone,
        String volumeMode
    ) {
        stopRinging(context);
        ensureChannel(context);

        currentRingingId = id;
        currentRingingLabel = label != null ? label : "RouteMe Alarm";
        currentRingingTime = time != null ? time : "";
        currentRingingChallenge = challenge != null ? challenge : "math";
        currentRingingRingtone = ringtone != null ? ringtone : "classic";

        // Wake screen briefly
        try {
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                PowerManager.WakeLock wl = pm.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                    "routeme:alarm_wakelock"
                );
                wl.acquire(15000L);
            }
        } catch (Exception ignored) {}

        // Play selected built-in or system alarm ringtone on ALARM audio stream
        try {
            Uri alarmUri = resolveRingtoneUri(context, currentRingingRingtone);
            boolean gradual = "gradual".equals(volumeMode);

            if (alarmUri != null) {
                MediaPlayer mp = new MediaPlayer();
                mp.setAudioAttributes(
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                );
                mp.setDataSource(context, alarmUri);
                mp.setLooping(true);
                currentVolume = gradual ? 0.25f : 1.0f;
                mp.setVolume(currentVolume, currentVolume);
                mp.prepare();
                mp.start();
                mediaPlayer = mp;

                if (gradual) {
                    volumeHandler = new Handler(Looper.getMainLooper());
                    volumeRunnable = new Runnable() {
                        @Override
                        public void run() {
                            if (mediaPlayer == null) return;
                            currentVolume = Math.min(1.0f, currentVolume + 0.06f);
                            try {
                                mediaPlayer.setVolume(currentVolume, currentVolume);
                            } catch (Exception ignored) {}
                            if (currentVolume < 1.0f && volumeHandler != null) {
                                volumeHandler.postDelayed(this, 2000L);
                            }
                        }
                    };
                    volumeHandler.postDelayed(volumeRunnable, 2000L);
                }
            }
        } catch (Exception ignored) {}

        // Vibrate continuously
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = new long[]{0, 600, 400};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    vibrator.vibrate(pattern, 0);
                }
                activeVibrator = vibrator;
            }
        } catch (Exception ignored) {}

        // Full-screen intent notification to wake/open MainActivity
        try {
            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            openIntent.putExtra(EXTRA_ALARM_ID, currentRingingId);
            openIntent.putExtra(EXTRA_LABEL, currentRingingLabel);
            openIntent.putExtra(EXTRA_TIME, currentRingingTime);
            openIntent.putExtra(EXTRA_CHALLENGE, currentRingingChallenge);
            openIntent.putExtra(EXTRA_RINGTONE, currentRingingRingtone);

            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
            PendingIntent fullScreenPi = PendingIntent.getActivity(context, NOTIFICATION_ID, openIntent, piFlags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(currentRingingLabel)
                .setContentText("No Snooze! Tap to solve and stop alarm")
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(fullScreenPi)
                .setFullScreenIntent(fullScreenPi, true);

            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.notify(NOTIFICATION_ID, builder.build());
            }
        } catch (Exception ignored) {}
    }

    public static void stopRinging(Context context) {
        currentRingingId = null;
        currentRingingLabel = null;
        currentRingingTime = null;
        currentRingingChallenge = null;
        currentRingingRingtone = null;

        if (volumeHandler != null && volumeRunnable != null) {
            volumeHandler.removeCallbacks(volumeRunnable);
        }
        volumeHandler = null;
        volumeRunnable = null;

        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                mediaPlayer.release();
            } catch (Exception ignored) {}
            mediaPlayer = null;
        }

        if (activeVibrator != null) {
            try {
                activeVibrator.cancel();
            } catch (Exception ignored) {}
            activeVibrator = null;
        }

        try {
            NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.cancel(NOTIFICATION_ID);
            }
        } catch (Exception ignored) {}
    }

    public static void scheduleNext(
        Context context,
        String id,
        String label,
        String time,
        String challenge,
        String ringtone,
        String repeatDays,
        String volumeMode
    ) {
        if (time == null || !time.contains(":")) return;
        String[] parts = time.split(":");
        int hour = Integer.parseInt(parts[0]);
        int minute = Integer.parseInt(parts[1]);

        Set<Integer> allowedDays = parseRepeatDays(repeatDays);
        Calendar now = Calendar.getInstance();
        Calendar target = null;

        for (int offset = 0; offset <= 7; offset++) {
            Calendar cand = Calendar.getInstance();
            cand.add(Calendar.DAY_OF_YEAR, offset);
            cand.set(Calendar.HOUR_OF_DAY, hour);
            cand.set(Calendar.MINUTE, minute);
            cand.set(Calendar.SECOND, 0);
            cand.set(Calendar.MILLISECOND, 0);

            if (cand.getTimeInMillis() <= now.getTimeInMillis() + 1000L) continue;
            if (!allowedDays.isEmpty() && !allowedDays.contains(calendarDayToJsDay(cand.get(Calendar.DAY_OF_WEEK)))) {
                continue;
            }
            target = cand;
            break;
        }

        if (target == null) return;

        saveAlarmToPrefs(context, id, label, time, challenge, ringtone, repeatDays, volumeMode);

        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.putExtra(EXTRA_ALARM_ID, id);
        intent.putExtra(EXTRA_LABEL, label);
        intent.putExtra(EXTRA_TIME, time);
        intent.putExtra(EXTRA_CHALLENGE, challenge);
        intent.putExtra(EXTRA_RINGTONE, ringtone != null ? ringtone : "classic");
        intent.putExtra(EXTRA_REPEAT_DAYS, repeatDays != null ? repeatDays : "");
        intent.putExtra(EXTRA_VOLUME_MODE, volumeMode != null ? volumeMode : "max");

        int reqCode = Math.abs(id.hashCode());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(context, reqCode, intent, flags);

        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent showIntent = new Intent(context, MainActivity.class);
        PendingIntent showPi = PendingIntent.getActivity(context, reqCode, showIntent, flags);

        try {
            AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(target.getTimeInMillis(), showPi);
            am.setAlarmClock(info, pi);
        } catch (SecurityException se) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, target.getTimeInMillis(), pi);
        }
    }

    public static void cancel(Context context, String id) {
        removeAlarmFromPrefs(context, id);
        Intent intent = new Intent(context, AlarmReceiver.class);
        int reqCode = Math.abs(id.hashCode());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(context, reqCode, intent, flags);
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            am.cancel(pi);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String id = intent.getStringExtra(EXTRA_ALARM_ID);
        String label = intent.getStringExtra(EXTRA_LABEL);
        String time = intent.getStringExtra(EXTRA_TIME);
        String challenge = intent.getStringExtra(EXTRA_CHALLENGE);
        String ringtone = intent.getStringExtra(EXTRA_RINGTONE);
        String repeatDays = intent.getStringExtra(EXTRA_REPEAT_DAYS);
        String volumeMode = intent.getStringExtra(EXTRA_VOLUME_MODE);

        if (id == null) id = "default";

        // Start ringing immediately with configured volume mode
        startRinging(context, id, label, time, challenge, ringtone, volumeMode);

        // Reschedule for the next matching day
        if (time != null) {
            scheduleNext(context, id, label, time, challenge, ringtone, repeatDays, volumeMode);
        }
    }
}
