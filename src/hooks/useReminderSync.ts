import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useApp } from '@/store/useApp';
import { applyReminders, requestPermission, setupNotifications } from '@/lib/notifications';
import { planReminders } from '@/logic/reminders';

const DEBOUNCE_MS = 1200;

/**
 * Keeps the scheduled notifications in step with the app: rebuilt (after a short pause) whenever quests,
 * streak or reminder settings change, and when the app returns to the foreground. Mount once at the root.
 */
export function useReminderSync(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let asked = false;

    const run = async () => {
      const s = useApp.getState();
      if (!s.ready || !s.stats) return;
      if (s.reminders.enabled && !asked) { asked = true; await requestPermission(); }
      await applyReminders(planReminders({
        now: new Date(), today: s.today, quests: s.quests,
        currentStreak: s.stats.currentStreak, completedToday: s.stats.completedToday, prefs: s.reminders,
      }));
    };
    const soon = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { void run(); }, DEBOUNCE_MS); };

    void setupNotifications();
    soon();
    const unsub = useApp.subscribe((state, prev) => {
      if (state.ready !== prev.ready || state.quests !== prev.quests || state.stats !== prev.stats
        || state.reminders !== prev.reminders || state.today !== prev.today) soon();
    });
    const app = AppState.addEventListener('change', (next) => { if (next === 'active') soon(); });
    return () => { if (timer) clearTimeout(timer); unsub(); app.remove(); };
  }, []);
}
