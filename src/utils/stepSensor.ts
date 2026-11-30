import { Capacitor, registerPlugin } from '@capacitor/core';

interface StepCounterPluginInterface {
  requestPermission(): Promise<{ granted: boolean }>;
  startListening(): Promise<{ supported: boolean }>;
  stopListening(): Promise<void>;
  addListener(
    eventName: 'stepDetected',
    listenerFunc: (data: { deltaSteps: number; totalSinceBoot: number }) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const NativeStepCounter = registerPlugin<StepCounterPluginInterface>('StepCounter');

export type StepSensorMode = 'native' | 'motion' | 'unsupported';

export function detectStepSensorMode(): StepSensorMode {
  if (Capacitor.isNativePlatform()) return 'native';
  if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) return 'motion';
  return 'unsupported';
}

export async function startStepSensor(
  onStepDelta: (delta: number, source: 'sensor' | 'motion') => void
): Promise<{ active: boolean; mode: StepSensorMode; stop: () => Promise<void>; message: string }> {
  const mode = detectStepSensorMode();

  if (mode === 'native') {
    try {
      const perm = await NativeStepCounter.requestPermission();
      if (!perm.granted) {
        return {
          active: false,
          mode,
          stop: async () => {},
          message: 'Activity recognition permission was denied.'
        };
      }
      const res = await NativeStepCounter.startListening();
      if (!res.supported) {
        return {
          active: false,
          mode,
          stop: async () => {},
          message: 'Hardware step counter sensor not available on this device.'
        };
      }
      const handle = await NativeStepCounter.addListener('stepDetected', (data) => {
        if (data.deltaSteps > 0) onStepDelta(data.deltaSteps, 'sensor');
      });
      return {
        active: true,
        mode,
        stop: async () => {
          await handle.remove();
          await NativeStepCounter.stopListening();
        },
        message: 'Connected to phone hardware step sensor.'
      };
    } catch {
      return {
        active: false,
        mode: 'unsupported',
        stop: async () => {},
        message: 'Native StepCounter plugin not synced yet. Using manual / motion mode.'
      };
    }
  }

  if (mode === 'motion') {
    // Request iOS 13+ permission if applicable
    const DME = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DME?.requestPermission === 'function') {
      const perm = await DME.requestPermission();
      if (perm !== 'granted') {
        return {
          active: false,
          mode,
          stop: async () => {},
          message: 'Motion sensor permission denied.'
        };
      }
    }

    let lastStepAt = 0;
    const handler = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.sqrt((acc.x ?? 0) ** 2 + (acc.y ?? 0) ** 2 + (acc.z ?? 0) ** 2);
      const now = Date.now();
      // Peak detection threshold above 1G (9.81 m/s^2) with 330ms debounce
      if (mag > 11.8 && now - lastStepAt > 330) {
        lastStepAt = now;
        onStepDelta(1, 'motion');
      }
    };

    window.addEventListener('devicemotion', handler);
    return {
      active: true,
      mode,
      stop: async () => {
        window.removeEventListener('devicemotion', handler);
      },
      message: 'Live motion pedometer active (browser accelerometer).'
    };
  }

  return {
    active: false,
    mode: 'unsupported',
    stop: async () => {},
    message: 'Step sensor requires a phone. Use quick-add buttons on desktop.'
  };
}
