import { Injectable, NgZone } from '@angular/core';
import { Router } from '@angular/router';
import { Storage } from '@ionic/storage-angular';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, LocalNotificationSchema } from '@capacitor/local-notifications';

// Reminders that the phone shows when the app is closed:
//   - results due: at 9:00 three days before a shipment's due date, and at 9:00 on the due
//     date, for each shipment that the lab has not responded to.
//   - results not sent: at 9:00 on the day after a result was saved on the phone, if it is
//     still not sent to the PT provider. Tapping it opens the Sync page.
// The plan is built again from storage each time the app goes to the background, so a
// response or a sync cancels the reminders that no longer apply.

/** The hour, in the phone's time, at which every reminder shows. */
export const REMINDER_HOUR = 9;
/** Days before the due date at which the first reminder shows. 0 is the due date itself. */
export const DUE_REMINDER_DAYS = [3, 0];
/** Android limits the alarms one app can set, so the plan keeps the earliest ones only. */
export const MAX_REMINDERS = 50;

export const SYNC_ROUTE = '/sync-all-shipments';
export const SHIPMENTS_ROUTE = '/all-pt-schemes';

/** Storage key: when the results-not-sent reminder shows, as an ISO time. */
const UNSENT_REMINDER_AT = 'unsentReminderAt';
/** Storage key: the page to open after the PIN, when a reminder was tapped before it. */
const PENDING_ROUTE = 'reminderRoute';
const UNSENT_ID = 1;
const FIRST_DUE_ID = 100;

export interface PlannedReminder {
  id: number;
  at: Date;
  title: string;
  body: string;
  route: string;
}

/** A shipment as /api/shipments/get returns it. Only the fields the plan reads. */
export interface ShipmentRow {
  mapId: string | number;
  shipmentCode: string;
  status: string;
  responseSwitch: string;
  resultDueDate: string;
  updatedOn: string;
}

/**
 * Reads the date part of a due date ("2026-12-31" or "2026-12-31 23:59:00") as a day in the
 * phone's time. Returns null for an empty or invalid date.
 */
export function dueDay(value: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!m) {
    return null;
  }
  const day = new Date(+m[1], +m[2] - 1, +m[3]);
  return day.getMonth() === +m[2] - 1 && day.getDate() === +m[3] ? day : null;
}

/** 9:00 on the given day, `daysLater` days on. */
export function reminderTime(day: Date, daysLater: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + daysLater, REMINDER_HOUR, 0, 0, 0);
}

function dayLabel(day: Date): string {
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Joins names as "A", "A and B" or "A, B and C". */
function joinNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Plans the results-due reminders. A shipment counts when it is open for responses, the lab
 * has not responded, and no unsent result for it is saved on the phone. Shipments that share
 * a due date share one reminder.
 */
export function planDueReminders(shipments: ShipmentRow[], unsentMapIds: Set<string>, now: Date): PlannedReminder[] {
  const byDay = new Map<number, { day: Date; codes: Set<string>; labs: number }>();
  for (const s of shipments ?? []) {
    const day = dueDay(s.resultDueDate);
    if (!day || s.status === 'finalized' || s.responseSwitch !== 'on' || (s.updatedOn ?? '') !== ''
      || unsentMapIds.has(String(s.mapId))) {
      continue;
    }
    const group = byDay.get(day.getTime()) ?? { day, codes: new Set<string>(), labs: 0 };
    group.codes.add(s.shipmentCode);
    group.labs++;
    byDay.set(day.getTime(), group);
  }

  const plan: Omit<PlannedReminder, 'id'>[] = [];
  for (const { day, codes, labs } of byDay.values()) {
    const shipmentsText = joinNames([...codes].sort());
    const labsText = labs > codes.size ? ` (${labs} labs)` : '';
    for (const daysBefore of DUE_REMINDER_DAYS) {
      const at = reminderTime(day, -daysBefore);
      if (at <= now) {
        continue;
      }
      plan.push({
        at,
        title: daysBefore === 0 ? 'Results due today' : `Results due in ${daysBefore} days`,
        body: `Submit results for ${shipmentsText}${labsText} by ${dayLabel(day)}.`,
        route: SHIPMENTS_ROUTE,
      });
    }
  }
  return plan
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_REMINDERS - 1)
    .map((r, i) => ({ ...r, id: FIRST_DUE_ID + i }));
}

/** Plans the results-not-sent reminder. Returns null when it has already shown. */
export function planUnsentReminder(unsentCount: number, at: Date, now: Date): PlannedReminder | null {
  if (unsentCount === 0 || at <= now) {
    return null;
  }
  return {
    id: UNSENT_ID,
    at,
    title: 'Results not sent',
    body: unsentCount === 1
      ? '1 result is saved on this phone but not sent to the PT provider. Tap to open Sync.'
      : `${unsentCount} results are saved on this phone but not sent to the PT provider. Tap to open Sync.`,
    route: SYNC_ROUTE,
  };
}

@Injectable({ providedIn: 'root' })
export class ReminderService {
  private started = false;

  constructor(
    private storage: Storage,
    private router: Router,
    private zone: NgZone,
  ) { }

  /** Listens for taps on reminders and plans them again whenever the app goes to the background. */
  start(): void {
    if (this.started || !Capacitor.isNativePlatform()) {
      return;
    }
    this.started = true;
    LocalNotifications.addListener('localNotificationActionPerformed', action =>
      this.zone.run(() => this.open(action.notification.extra?.route)));
    // Ionic's platform.pause does not fire under Capacitor, so listen on the App plugin.
    App.addListener('pause', () => { this.refresh(); });
  }

  /** Asks for permission to show notifications, once. Android 12 and earlier grant it without asking. */
  async askPermission(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    try {
      const { display } = await LocalNotifications.checkPermissions();
      if (display === 'prompt' || display === 'prompt-with-rationale') {
        await LocalNotifications.requestPermissions();
      }
    } catch {
      // A phone that cannot show notifications runs the app as before.
    }
  }

  /** Cancels every planned reminder, then plans them again from what the phone has stored. */
  async refresh(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    try {
      const plan = await this.plan(new Date());
      await this.cancelAll();
      if (plan.length === 0 || (await LocalNotifications.checkPermissions()).display !== 'granted') {
        return;
      }
      await LocalNotifications.schedule({ notifications: plan.map(r => this.toNotification(r)) });
    } catch (e) {
      console.error('Reminders not planned', e);
    }
  }

  /** Cancels every planned reminder. Called on log out. */
  async clear(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    await this.storage.remove(UNSENT_REMINDER_AT);
    await this.cancelAll().catch(() => { });
  }

  /** The page that a reminder tapped before the PIN asked for, once. */
  async takePendingRoute(): Promise<string | null> {
    const route = await this.storage.get(PENDING_ROUTE);
    if (route) {
      await this.storage.remove(PENDING_ROUTE);
    }
    return route === SYNC_ROUTE || route === SHIPMENTS_ROUTE ? route : null;
  }

  private async plan(now: Date): Promise<PlannedReminder[]> {
    const [login, pin, shipments, localForms] = await Promise.all([
      this.storage.get('participantLogin'),
      this.storage.get('appPin'),
      this.storage.get('shipmentArray'),
      this.storage.get('localShipmentForm'),
    ]);
    // No reminders until a login and a PIN are set: the login page removes the PIN.
    if (!login?.id || !pin) {
      return [];
    }
    const unsent: { mapId: string | number }[] =
      (localForms ?? []).find((f: { loginID: unknown }) => f.loginID == login.id)?.shipmentArray ?? [];
    const unsentMapIds = new Set(unsent.map(f => String(f.mapId)));

    let unsentAt: Date | null = null;
    if (unsent.length === 0) {
      await this.storage.remove(UNSENT_REMINDER_AT);
    } else {
      const stored = await this.storage.get(UNSENT_REMINDER_AT);
      unsentAt = stored ? new Date(stored) : reminderTime(now, 1);
      if (!stored) {
        await this.storage.set(UNSENT_REMINDER_AT, unsentAt.toISOString());
      }
    }

    const unsentReminder = unsentAt ? planUnsentReminder(unsent.length, unsentAt, now) : null;
    return [
      ...(unsentReminder ? [unsentReminder] : []),
      ...planDueReminders(Array.isArray(shipments) ? shipments : [], unsentMapIds, now),
    ];
  }

  private toNotification(r: PlannedReminder): LocalNotificationSchema {
    return {
      id: r.id,
      title: r.title,
      body: r.body,
      largeBody: r.body,
      schedule: { at: r.at },
      // An exact alarm needs a permission that Google Play restricts, and without it the
      // plugin opens the Alarms settings screen. A reminder a few minutes late is fine.
      isExactNotification: false,
      smallIcon: 'ic_stat_ept',
      extra: { route: r.route },
    };
  }

  private async cancelAll(): Promise<void> {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: notifications.map(n => ({ id: n.id })) });
    }
  }

  /** Opens the reminder's page. Before the PIN, keeps it for enter-app-password to open. */
  private async open(route: unknown): Promise<void> {
    if (route !== SYNC_ROUTE && route !== SHIPMENTS_ROUTE) {
      return;
    }
    const locked = ['/', '/enter-app-password', '/login', '/app-password', '/forgot-password'];
    if (locked.includes(this.router.url.split('?')[0])) {
      await this.storage.set(PENDING_ROUTE, route);
    } else {
      this.router.navigateByUrl(route);
    }
  }
}
