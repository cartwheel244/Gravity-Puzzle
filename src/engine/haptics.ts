import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';

const isNative = () => Capacitor.isNativePlatform();

export async function initNativeChrome(): Promise<void> {
  if (!isNative()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#19100a' });
  } catch {
    // Ignore on platforms/versions where status bar customization is unsupported
  }
}

export function hapticLight(): void {
  if (!isNative()) return;
  void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function hapticMedium(): void {
  if (!isNative()) return;
  void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
}

export function hapticReject(): void {
  if (!isNative()) return;
  void Haptics.notification({ type: NotificationType.Error }).catch(() => {});
}

export function hapticSuccess(): void {
  if (!isNative()) return;
  void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}
