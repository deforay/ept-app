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
/** How long a reminder tapped before the PIN waits for the PIN, in milliseconds. */
export const PENDING_ROUTE_TTL = 10 * 60 * 1000;

export const SYNC_ROUTE = '/sync-all-shipments';
export const SHIPMENTS_ROUTE = '/all-pt-schemes';

/** Pages where a tap must not navigate: the app is locked, or a result form may be half filled. */
const LOCKED_ROUTES = ['/', '/enter-app-password', '/login', '/app-password', '/forgot-password'];
const FORM_ROUTES = [
  '/dts-hiv-serology', '/dts-hiv-viralload', '/dbs-eid', '/rapid-hiv-recency-testing', '/covid-19',
  '/profile', '/change-password',
];

/** Storage key: the unsent results the results-not-sent reminder is for, and when it shows. */
const UNSENT_REMINDER = 'unsentReminder';
/** Storage key: mapIds sent from this phone that the stored shipment list does not show yet, per account. */
const SENT_MAP_IDS = 'sentMapIds';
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
  participantId: string | number;
  shipmentCode: string;
  status: string;
  responseSwitch: string;
  resultDueDate: string;
  updatedOn: string;
}

/** What the results-not-sent reminder is for. */
export interface UnsentState {
  /** The login and server, as accountKey() gives them. */
  loginId: string;
  mapIds: string[];
  /** ISO time at which the reminder shows. */
  at: string;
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
 * has not responded, and no result for it is saved on the phone or sent from it. Shipments
 * that share a due date share one reminder.
 */
export function planDueReminders(shipments: ShipmentRow[], skipMapIds: Set<string>, now: Date): PlannedReminder[] {
  const byDay = new Map<number, { day: Date; codes: Set<string>; labs: Set<string> }>();
  for (const s of shipments ?? []) {
    const day = dueDay(s.resultDueDate);
    if (!day || s.status === 'finalized' || s.responseSwitch !== 'on' || (s.updatedOn ?? '') !== ''
      || skipMapIds.has(String(s.mapId))) {
      continue;
    }
    const group = byDay.get(day.getTime()) ?? { day, codes: new Set<string>(), labs: new Set<string>() };
    group.codes.add(s.shipmentCode);
    // Servers that leave out participantId count each row as its own lab.
    group.labs.add(String(s.participantId ?? `row-${s.mapId}`));
    byDay.set(day.getTime(), group);
  }

  const plan: Omit<PlannedReminder, 'id'>[] = [];
  for (const { day, codes, labs } of byDay.values()) {
    const shipmentsText = joinNames([...codes].sort());
    const labsText = labs.size > 1 ? ` (${labs.size} labs)` : '';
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

/**
 * Works out what the results-not-sent reminder is for. It shows at 9:00 on the day after
 * a result is saved. A newly saved result moves it to the next day. Returns null when no
 * result is unsent.
 */
export function nextUnsentState(stored: UnsentState | null, loginId: string, unsentMapIds: string[], now: Date): UnsentState | null {
  if (unsentMapIds.length === 0) {
    return null;
  }
  const known = stored?.loginId === loginId ? new Set(stored.mapIds) : new Set<string>();
  const hasNew = unsentMapIds.some(id => !known.has(id));
  return {
    loginId,
    mapIds: [...unsentMapIds].sort(),
    at: hasNew || !stored ? reminderTime(now, 1).toISOString() : stored.at,
  };
}

/** Names one login on one ePT server. A mapId means something only within one account. */
export function accountKey(loginId: unknown, apiUrl: unknown): string {
  return `${loginId}@${apiUrl ?? ''}`;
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
  /** Serialises markSent, so two sends do not overwrite each other's mapIds. */
  private sentQueue: Promise<void> = Promise.resolve();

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

  /**
   * Asks for permission to show notifications, the first time only. After a denial Android
   * reports 'prompt-with-rationale' or 'denied', and the app does not ask again: the lab
   * can turn notifications on in the phone's settings. Android 12 and earlier grant it
   * without asking.
   */
  async askPermission(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }
    try {
      if ((await LocalNotifications.checkPermissions()).display === 'prompt') {
        await LocalNotifications.requestPermissions();
      }
    } catch {
      // A phone that cannot show notifications runs the app as before.
    }
  }

  /**
   * Records results the server accepted, so no due reminder shows for them before the list
   * refreshes, then plans the reminders again so the ones for these results are cancelled.
   */
  async markSent(mapIds: (string | number)[]): Promise<void> {
    const ids = mapIds.filter(id => id !== undefined && id !== null && id !== '').map(String);
    if (ids.length === 0) {
      return;
    }
    await this.updateSent(async (sent, account) => {
      if (!account) {
        return sent;
      }
      return { account, mapIds: [...new Set([...(sent?.account === account ? sent.mapIds : []), ...ids])] };
    });
    await this.refresh();
  }

  /** Runs one read-change-write of the sent mapIds at a time, so no update is lost. */
  private updateSent(change: (sent: { account: string; mapIds: string[] } | null, account: string | null) =>
    Promise<{ account: string; mapIds: string[] } | null>): Promise<string[]> {
    let result: string[] = [];
    this.sentQueue = this.sentQueue.then(async () => {
      const [sent, login, apiUrl] = await Promise.all([
        this.storage.get(SENT_MAP_IDS), this.storage.get('participantLogin'), this.storage.get('apiUrl'),
      ]);
      const account = login?.id ? accountKey(login.id, apiUrl) : null;
      const next = await change(sent?.account ? sent : null, account);
      if (next) {
        await this.storage.set(SENT_MAP_IDS, next);
      } else {
        await this.storage.remove(SENT_MAP_IDS);
      }
      result = next && next.account === account ? next.mapIds : [];
    }).catch(e => console.error('Sent results not recorded', e));
    return this.sentQueue.then(() => result);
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
    try {
      await this.cancelAll();
    } catch (e) {
      console.error('Reminders not cancelled', e);
    }
    try {
      await this.storage.remove(UNSENT_REMINDER);
      await this.storage.remove(PENDING_ROUTE);
      await this.updateSent(async () => null);
    } catch (e) {
      console.error('Reminder state not cleared', e);
    }
  }

  /** The page that a reminder tapped in the last few minutes, before the PIN, asked for. Once. */
  async takePendingRoute(): Promise<string | null> {
    const pending = await this.storage.get(PENDING_ROUTE);
    if (!pending) {
      return null;
    }
    await this.storage.remove(PENDING_ROUTE);
    const fresh = typeof pending.at === 'number' && Date.now() - pending.at < PENDING_ROUTE_TTL;
    return fresh && (pending.route === SYNC_ROUTE || pending.route === SHIPMENTS_ROUTE) ? pending.route : null;
  }

  private async plan(now: Date): Promise<PlannedReminder[]> {
    const [login, pin, apiUrl, shipments, localForms, storedUnsent] = await Promise.all([
      this.storage.get('participantLogin'),
      this.storage.get('appPin'),
      this.storage.get('apiUrl'),
      this.storage.get('shipmentArray'),
      this.storage.get('localShipmentForm'),
      this.storage.get(UNSENT_REMINDER),
    ]);
    // No reminders until a login and a PIN are set: the login page removes the PIN.
    if (!login?.id || !pin) {
      return [];
    }
    const rows: ShipmentRow[] = Array.isArray(shipments) ? shipments : [];
    const unsent: { mapId: string | number }[] =
      (localForms ?? []).find((f: { loginID: unknown }) => f.loginID == login.id)?.shipmentArray ?? [];
    const unsentMapIds = unsent.map(f => String(f.mapId));

    const unsentState = nextUnsentState(storedUnsent ?? null, accountKey(login.id, apiUrl), unsentMapIds, now);
    if (unsentState) {
      await this.storage.set(UNSENT_REMINDER, unsentState);
    } else {
      await this.storage.remove(UNSENT_REMINDER);
    }

    // A sent mapId stops counting once the stored list shows the response, or drops the shipment.
    const waiting = new Set(rows.filter(s => (s.updatedOn ?? '') === '').map(s => String(s.mapId)));
    const sent = await this.updateSent(async (stored, account) => stored && stored.account === account
      ? { account, mapIds: stored.mapIds.filter(id => waiting.has(id)) }
      : null);

    const unsentReminder = unsentState ? planUnsentReminder(unsentMapIds.length, new Date(unsentState.at), now) : null;
    // A view-only login cannot submit results, so it gets no due reminders.
    const due = login.viewOnlyAccess === true || login.viewOnlyAccess === 'yes'
      ? []
      : planDueReminders(rows, new Set([...unsentMapIds, ...sent]), now);
    return [...(unsentReminder ? [unsentReminder] : []), ...due];
  }

  private toNotification(r: PlannedReminder): LocalNotificationSchema {
    return {
      id: r.id,
      title: r.title,
      body: r.body,
      largeBody: r.body,
      // allowWhileIdle lets the alarm fire while the phone dozes. Without it, a 9:00
      // reminder can wait until the phone next wakes.
      schedule: { at: r.at, allowWhileIdle: true },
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

  /**
   * Opens the reminder's page. Before the PIN, keeps it for enter-app-password to open.
   * On a result form, stays put, because leaving would lose what the lab has typed.
   */
  private async open(route: unknown): Promise<void> {
    if (route !== SYNC_ROUTE && route !== SHIPMENTS_ROUTE) {
      return;
    }
    const current = this.router.url.split('?')[0];
    if (LOCKED_ROUTES.includes(current)) {
      await this.storage.set(PENDING_ROUTE, { route, at: Date.now() });
    } else if (!FORM_ROUTES.some(f => current === f || current.startsWith(f + '/'))) {
      this.router.navigateByUrl(route);
    }
  }
}
