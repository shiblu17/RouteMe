import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { AlarmChallengeType, AlarmItem, AlarmRingtone } from './types';

export interface ActiveNativeAlarm {
  active: boolean;
  id?: string;
  label?: string;
  time?: string;
  challengeType?: AlarmChallengeType;
  ringtone?: AlarmRingtone;
}

export interface AlarmPermissionStatus {
  notifications: boolean;
  exactAlarm: boolean;
}

export interface NativeAppVersion {
  versionCode: number;
  versionName: string;
  webHash?: string;
}

export interface NativeOtaResult {
  ok: boolean;
  webHash?: string;
  applied?: boolean;
}

export interface DndStatus {
  granted: boolean;
  active: boolean;
}

export interface FocusModeResult {
  ok: boolean;
  dndActive?: boolean;
  pinned?: boolean;
}

interface RouteMeAlarmNative {
  scheduleAlarm(opts: {
    id: string;
    label: string;
    time: string;
    challengeType: AlarmChallengeType;
    ringtone: AlarmRingtone;
    repeatDays: string;
    volumeMode: string;
  }): Promise<void>;
  cancelAlarm(opts: { id: string }): Promise<void>;
  stopRinging(): Promise<void>;
  testNativeAlarm(opts: {
    id: string;
    label: string;
    time: string;
    challengeType: AlarmChallengeType;
    ringtone: AlarmRingtone;
    volumeMode: string;
  }): Promise<void>;
  getActiveAlarm(): Promise<ActiveNativeAlarm>;
  getPermissionStatus(): Promise<AlarmPermissionStatus>;
  requestAlarmPermissions(): Promise<void>;
  openBatterySettings(): Promise<void>;
  getAppVersion(): Promise<NativeAppVersion>;
  applyOtaUpdate(opts: { bundleUrl: string; webHash: string }): Promise<NativeOtaResult>;
  getDndStatus(): Promise<DndStatus>;
  requestDndPermission(): Promise<void>;
  updateHomeWidget(opts: {
    tasksText: string;
    focusText: string;
    alarmText: string;
  }): Promise<void>;
  setNightlyReminder(opts: { enabled: boolean; hour: number; minute: number }): Promise<void>;
  requestMicPermission(): Promise<{ granted: boolean }>;
  openAppSettings(): Promise<void>;
  startVoiceInput(opts: { lang: string; prompt: string }): Promise<{ transcript: string }>;
  setFocusMode(opts: {
    active: boolean;
    enableDnd: boolean;
    pinScreen: boolean;
  }): Promise<FocusModeResult>;
  showLiveNotification(opts: { title: string; body: string; ongoing: boolean }): Promise<void>;
  clearLiveNotification(): Promise<void>;
  consumeLaunchTab(): Promise<{ tab: string }>;
  addListener(
    eventName: 'alarmTriggered',
    listenerFunc: (data: {
      id: string;
      label: string;
      time: string;
      challengeType: AlarmChallengeType;
    }) => void,
  ): Promise<PluginListenerHandle>;
}

const NativePlugin = registerPlugin<RouteMeAlarmNative>('RouteMeAlarm');

export const isNativeAlarmSupported = (): boolean => Capacitor.isNativePlatform();

export async function syncNativeAlarm(alarm: AlarmItem): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    if (alarm.enabled) {
      await NativePlugin.scheduleAlarm({
        id: alarm.id,
        label: alarm.label,
        time: alarm.time,
        challengeType: alarm.challengeType,
        ringtone: alarm.ringtone ?? 'classic',
        repeatDays: alarm.repeatDays && alarm.repeatDays.length > 0 ? alarm.repeatDays.join(',') : '',
        volumeMode: alarm.volumeMode ?? 'max',
      });
    } else {
      await NativePlugin.cancelAlarm({ id: alarm.id });
    }
  } catch {
    // Ignore native bridge errors gracefully
  }
}

export async function cancelNativeAlarm(id: string): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.cancelAlarm({ id });
  } catch {
    // Ignore
  }
}

export async function stopNativeAlarm(): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.stopRinging();
  } catch {
    // Ignore
  }
}

export async function testNativeAlarmSound(alarm: AlarmItem): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.testNativeAlarm({
      id: alarm.id,
      label: alarm.label,
      time: alarm.time,
      challengeType: alarm.challengeType,
      ringtone: alarm.ringtone ?? 'classic',
      volumeMode: alarm.volumeMode ?? 'max',
    });
  } catch {
    // Ignore
  }
}

export async function getActiveNativeAlarm(): Promise<ActiveNativeAlarm> {
  if (!isNativeAlarmSupported()) return { active: false };
  try {
    return await NativePlugin.getActiveAlarm();
  } catch {
    return { active: false };
  }
}

export async function getNativeAlarmPermissions(): Promise<AlarmPermissionStatus> {
  if (!isNativeAlarmSupported()) return { notifications: true, exactAlarm: true };
  try {
    return await NativePlugin.getPermissionStatus();
  } catch {
    return { notifications: true, exactAlarm: true };
  }
}

export async function requestNativeAlarmPermissions(): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.requestAlarmPermissions();
  } catch {
    // Ignore
  }
}

export async function openNativeBatterySettings(): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.openBatterySettings();
  } catch {
    // Ignore
  }
}

export async function getNativeAppVersion(): Promise<NativeAppVersion | null> {
  if (!isNativeAlarmSupported()) return null;
  try {
    return await NativePlugin.getAppVersion();
  } catch {
    return null;
  }
}

export async function applyNativeOtaUpdate(
  bundleUrl: string,
  webHash: string,
): Promise<NativeOtaResult | null> {
  if (!isNativeAlarmSupported()) return null;
  try {
    return await NativePlugin.applyOtaUpdate({ bundleUrl, webHash });
  } catch {
    return null;
  }
}

export async function getNativeDndStatus(): Promise<DndStatus> {
  if (!isNativeAlarmSupported()) return { granted: false, active: false };
  try {
    return await NativePlugin.getDndStatus();
  } catch {
    return { granted: false, active: false };
  }
}

export async function requestNativeDndPermission(): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.requestDndPermission();
  } catch {
    // Ignore
  }
}

export async function updateNativeHomeWidget(
  tasksText: string,
  focusText: string,
  alarmText: string,
): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.updateHomeWidget({ tasksText, focusText, alarmText });
  } catch {
    // Ignore
  }
}

export async function setNativeNightlyReminder(
  enabled: boolean,
  hour = 22,
  minute = 0,
): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.setNightlyReminder({ enabled, hour, minute });
  } catch {
    // Ignore
  }
}

export async function requestNativeMicPermission(): Promise<boolean> {
  if (!isNativeAlarmSupported()) return true;
  try {
    const res = await NativePlugin.requestMicPermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function openNativeAppSettings(): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.openAppSettings();
  } catch {
    // Ignore
  }
}

export async function startNativeVoiceInput(locale: 'bn' | 'en'): Promise<string> {
  if (!isNativeAlarmSupported()) return '';
  const res = await NativePlugin.startVoiceInput({
    lang: locale === 'en' ? 'en-US' : 'bn-BD',
    prompt: locale === 'en' ? 'Speak your task or alarm...' : 'কাজ বা অ্যালার্মের কথা বলুন...',
  });
  return String(res?.transcript || '').trim();
}

export async function setNativeFocusMode(
  active: boolean,
  enableDnd: boolean,
  pinScreen: boolean,
): Promise<FocusModeResult | null> {
  if (!isNativeAlarmSupported()) return null;
  try {
    return await NativePlugin.setFocusMode({ active, enableDnd, pinScreen });
  } catch {
    return null;
  }
}

export async function showNativeLiveNotification(
  title: string,
  body: string,
  ongoing = true,
): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.showLiveNotification({ title, body, ongoing });
  } catch {
    // Ignore on older APKs
  }
}

export async function clearNativeLiveNotification(): Promise<void> {
  if (!isNativeAlarmSupported()) return;
  try {
    await NativePlugin.clearLiveNotification();
  } catch {
    // Ignore
  }
}

export async function consumeNativeLaunchTab(): Promise<string> {
  if (!isNativeAlarmSupported()) return '';
  try {
    const res = await NativePlugin.consumeLaunchTab();
    return res?.tab || '';
  } catch {
    return '';
  }
}

export async function listenNativeAlarmTrigger(
  cb: (data: {
    id: string;
    label: string;
    time: string;
    challengeType: AlarmChallengeType;
  }) => void,
): Promise<PluginListenerHandle | null> {
  if (!isNativeAlarmSupported()) return null;
  try {
    return await NativePlugin.addListener('alarmTriggered', cb);
  } catch {
    return null;
  }
}
