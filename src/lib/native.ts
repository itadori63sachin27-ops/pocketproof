import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { formatPaise } from './money';

export const isNativeAndroid = (): boolean => {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
};

// Subtle tactile haptics for keypad, switches, and alerts
export const triggerHaptic = async (
  type: 'light' | 'medium' | 'heavy' | 'selection' | 'error' | 'success' = 'light'
): Promise<void> => {
  try {
    if (Capacitor.isPluginAvailable('Haptics')) {
      switch (type) {
        case 'light':
        case 'selection':
          await Haptics.impact({ style: ImpactStyle.Light });
          break;
        case 'medium':
          await Haptics.impact({ style: ImpactStyle.Medium });
          break;
        case 'heavy':
          await Haptics.impact({ style: ImpactStyle.Heavy });
          break;
        case 'error':
          await Haptics.notification({ type: NotificationType.Error });
          break;
        case 'success':
          await Haptics.notification({ type: NotificationType.Success });
          break;
      }
    } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      if (type === 'light') navigator.vibrate(12);
      else if (type === 'medium') navigator.vibrate(25);
      else if (type === 'heavy' || type === 'error') navigator.vibrate([40, 30, 40]);
      else navigator.vibrate(18);
    }
  } catch (err) {
    // Graceful degradation on unsupported devices
    console.debug('Haptics not supported or permitted:', err);
  }
};

// Initialize native status bar and hide splash screen
export const initializeNativeMobileUI = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform()) return;

  try {
    // Status bar dark theme
    if (Capacitor.isPluginAvailable('StatusBar')) {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#020617' });
    }

    // Dismiss splash screen smoothly after app is ready
    if (Capacitor.isPluginAvailable('SplashScreen')) {
      await SplashScreen.hide({ fadeOutDuration: 300 });
    }
  } catch (err) {
    console.warn('Native mobile UI init error:', err);
  }
};

// Android hardware back button handler
export const registerBackButtonHandler = (
  onBack: () => void,
  isAtRoot: boolean
): (() => void) => {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('App')) {
    return () => {};
  }

  const listener = App.addListener('backButton', () => {
    if (isAtRoot) {
      App.exitApp();
    } else {
      onBack();
    }
  });

  return () => {
    listener.then(handle => handle.remove()).catch(() => {});
  };
};

// Morning Safe Allowance Daily Reminder (100% Free on-device Android AlarmManager)
export const scheduleDailyAllowanceNotification = async (
  safeDailyPaise: bigint
): Promise<boolean> => {
  if (!Capacitor.isPluginAvailable('LocalNotifications')) {
    return false;
  }

  try {
    const permStatus = await LocalNotifications.checkPermissions();
    if (permStatus.display !== 'granted') {
      const req = await LocalNotifications.requestPermissions();
      if (req.display !== 'granted') return false;
    }

    // Cancel existing daily schedule ID 101 to avoid duplicate notifications
    await LocalNotifications.cancel({ notifications: [{ id: 101 }] });

    // Schedule next 9:00 AM notification
    const now = new Date();
    const scheduledTime = new Date();
    scheduledTime.setHours(9, 0, 0, 0);
    if (scheduledTime <= now) {
      scheduledTime.setDate(scheduledTime.getDate() + 1);
    }

    await LocalNotifications.schedule({
      notifications: [
        {
          id: 101,
          title: 'PocketProof ☀️ Safe Daily Allowance',
          body: `Today's safe daily spend is ${formatPaise(safeDailyPaise)}. Stay within this to last the month!`,
          schedule: {
            at: scheduledTime,
            repeats: true,
            every: 'day',
          },
          smallIcon: 'ic_launcher_round',
          iconColor: '#10b981',
        },
      ],
    });
    return true;
  } catch (err) {
    console.warn('Failed to schedule local notification:', err);
    return false;
  }
};

// Native sharing for group split receipts or reports
export const shareContent = async (title: string, text: string): Promise<boolean> => {
  try {
    if (Capacitor.isPluginAvailable('Share')) {
      await Share.share({
        title,
        text,
        dialogTitle: 'Share with PocketProof',
      });
      return true;
    } else if (typeof navigator !== 'undefined' && navigator.share) {
      await navigator.share({ title, text });
      return true;
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  } catch (err) {
    console.debug('Share cancelled or not available:', err);
    return false;
  }
};
