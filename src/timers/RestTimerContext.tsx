/**
 * Rest-timer state. Timers are keyed by id (the exercise slot id), so logging a
 * new set on the same exercise replaces its timer, while two different exercises
 * running at once produce two timers = a dynamic superset (design.md §2, §6).
 *
 * Each timer stores an absolute `endsAt` (epoch ms). Remaining time is always
 * recomputed from the wall clock, so backgrounding/locking never drifts it. A 1s
 * tick only exists to re-render while at least one timer is active.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Vibration } from 'react-native';
import {
  cancelRestNotification,
  ensureNotificationSetup,
  scheduleRestNotification,
} from './notifications';

export interface RestTimer {
  id: string;
  label: string;
  durationSec: number;
  endsAt: number; // epoch ms
  notificationId?: string;
  pausedRemainingSec?: number; // set only while paused
}

export function remainingSec(t: RestTimer, nowMs: number): number {
  if (t.pausedRemainingSec != null) return t.pausedRemainingSec;
  return Math.max(0, Math.round((t.endsAt - nowMs) / 1000));
}

interface RestTimerApi {
  timers: RestTimer[];
  nowMs: number;
  start: (id: string, label: string, durationSec: number) => void;
  addTime: (id: string, deltaSec: number) => void;
  togglePause: (id: string) => void;
  dismiss: (id: string) => void;
  clearAll: () => void;
}

const Ctx = createContext<RestTimerApi | null>(null);

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [timers, setTimers] = useState<RestTimer[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const alerted = useRef<Set<string>>(new Set());

  useEffect(() => {
    void ensureNotificationSetup();
  }, []);

  // 1s tick only while timers exist; fires vibration when one crosses zero.
  useEffect(() => {
    if (timers.length === 0) return;
    const iv = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      for (const t of timers) {
        if (t.pausedRemainingSec == null && t.endsAt <= now && !alerted.current.has(t.id)) {
          alerted.current.add(t.id);
          Vibration.vibrate(600);
        }
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [timers]);

  const start = useCallback((id: string, label: string, durationSec: number) => {
    alerted.current.delete(id);
    setTimers((prev) => {
      const existing = prev.find((t) => t.id === id);
      void cancelRestNotification(existing?.notificationId);
      const timer: RestTimer = { id, label, durationSec, endsAt: Date.now() + durationSec * 1000 };
      const next = prev.filter((t) => t.id !== id).concat(timer);
      // Schedule the notification and patch its id back in.
      void scheduleRestNotification(label, durationSec).then((notificationId) => {
        if (notificationId) {
          setTimers((cur) => cur.map((t) => (t.id === id ? { ...t, notificationId } : t)));
        }
      });
      return next;
    });
    setNowMs(Date.now());
  }, []);

  const reschedule = useCallback((t: RestTimer, remaining: number) => {
    void cancelRestNotification(t.notificationId);
    return scheduleRestNotification(t.label, remaining);
  }, []);

  const addTime = useCallback(
    (id: string, deltaSec: number) => {
      alerted.current.delete(id);
      setTimers((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          if (t.pausedRemainingSec != null) {
            return { ...t, pausedRemainingSec: Math.max(0, t.pausedRemainingSec + deltaSec) };
          }
          const updated = { ...t, endsAt: t.endsAt + deltaSec * 1000 };
          const remaining = Math.max(0, Math.round((updated.endsAt - Date.now()) / 1000));
          void reschedule(t, remaining).then((notificationId) => {
            setTimers((cur) => cur.map((x) => (x.id === id ? { ...x, notificationId } : x)));
          });
          return updated;
        }),
      );
    },
    [reschedule],
  );

  const togglePause = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (t.pausedRemainingSec != null) {
          // resume
          const endsAt = Date.now() + t.pausedRemainingSec * 1000;
          void scheduleRestNotification(t.label, t.pausedRemainingSec).then((notificationId) => {
            setTimers((cur) =>
              cur.map((x) => (x.id === id ? { ...x, notificationId } : x)),
            );
          });
          return { ...t, endsAt, pausedRemainingSec: undefined, notificationId: undefined };
        }
        // pause
        const remaining = Math.max(0, Math.round((t.endsAt - Date.now()) / 1000));
        void cancelRestNotification(t.notificationId);
        return { ...t, pausedRemainingSec: remaining, notificationId: undefined };
      }),
    );
  }, []);

  const dismiss = useCallback((id: string) => {
    alerted.current.delete(id);
    setTimers((prev) => {
      const t = prev.find((x) => x.id === id);
      void cancelRestNotification(t?.notificationId);
      return prev.filter((x) => x.id !== id);
    });
  }, []);

  const clearAll = useCallback(() => {
    setTimers((prev) => {
      for (const t of prev) void cancelRestNotification(t.notificationId);
      return [];
    });
    alerted.current.clear();
  }, []);

  return (
    <Ctx.Provider value={{ timers, nowMs, start, addTime, togglePause, dismiss, clearAll }}>
      {children}
    </Ctx.Provider>
  );
}

export function useRestTimers(): RestTimerApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRestTimers must be used within RestTimerProvider');
  return ctx;
}
