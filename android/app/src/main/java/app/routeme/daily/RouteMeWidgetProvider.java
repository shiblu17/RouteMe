package app.routeme.daily;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class RouteMeWidgetProvider extends AppWidgetProvider {

    private static final String PREFS = "routeme_widget_prefs";
    private static final String KEY_TASKS = "tasks_text";
    private static final String KEY_FOCUS = "focus_text";
    private static final String KEY_ALARM = "alarm_text";

    public static void saveAndRefresh(Context context, String tasksText, String focusText, String alarmText) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(KEY_TASKS, tasksText != null ? tasksText : "Tasks: 0 / 0")
            .putString(KEY_FOCUS, focusText != null ? focusText : "Focus today: 0m")
            .putString(KEY_ALARM, alarmText != null ? alarmText : "No Alarm")
            .apply();

        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName widget = new ComponentName(context, RouteMeWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(widget);
        for (int id : ids) {
            updateAppWidget(context, manager, id);
        }
    }

    static void updateAppWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String tasksText = prefs.getString(KEY_TASKS, "Tasks: 0 / 0");
        String focusText = prefs.getString(KEY_FOCUS, "Focus today: 0m");
        String alarmText = prefs.getString(KEY_ALARM, "No Alarm");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.routeme_widget);
        views.setTextViewText(R.id.widget_tasks, tasksText);
        views.setTextViewText(R.id.widget_focus, focusText);
        views.setTextViewText(R.id.widget_alarm, alarmText);

        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, pi);

        views.setOnClickPendingIntent(R.id.widget_btn_tasks, makeTabIntent(context, 101, "tasks"));
        views.setOnClickPendingIntent(R.id.widget_btn_focus, makeTabIntent(context, 102, "focus"));
        views.setOnClickPendingIntent(R.id.widget_btn_ai, makeTabIntent(context, 103, "ai"));

        manager.updateAppWidget(appWidgetId, views);
    }

    private static PendingIntent makeTabIntent(Context context, int requestCode, String tab) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra(RouteMeAlarmPlugin.EXTRA_OPEN_TAB, tab);
        return PendingIntent.getActivity(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }
}
