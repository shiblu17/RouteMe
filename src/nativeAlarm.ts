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

interface RouteMeAlarmNative {
  scheduleAlarm(opts: {
    id: string;
    label: string;
    time: string;
    challengeType: AlarmChallengeType;
    ringtone: AlarmRingtone;
  }): Promise<void>;
  cancelAlarm(opts: { id: string }): Promise<void>;
  stopRinging(): Promise<void>;
  testNativeAlarm(opts: {
    id: string;
    label: string;
    time: string;
    challengeType: AlarmChallengeType;
    ringtone: AlarmRingtone;
  }): Promise<void>;
  getActiveAlarm(): Promise<ActiveNativeAlarm>;
  getPermissionStatus(): Promise<AlarmPermissionStatus>;
  requestAlarmPermissions(): Promise<void>;
  openBatterySettings(): Promise<void>;
  getAppVersion(): Promise<NativeAppVersion>;
  applyOtaUpdate(opts: { bundleUrl: string; webHash: string }): Promise<NativeOtaResult>;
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
