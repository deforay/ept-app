import {
  dueDay, planDueReminders, planUnsentReminder, reminderTime, ShipmentRow,
  MAX_REMINDERS, SHIPMENTS_ROUTE, SYNC_ROUTE,
} from './reminder.service';

function shipment(over: Partial<ShipmentRow> = {}): ShipmentRow {
  return {
    mapId: '1', shipmentCode: 'Panel43-Screening', status: 'shipped', responseSwitch: 'on',
    resultDueDate: '2026-12-31 23:59:00', updatedOn: '', ...over,
  };
}

describe('reminder plan', () => {
  const now = new Date(2026, 11, 4, 14, 0);

  it('reads the date part of a due date in the phone time', () => {
    expect(dueDay('2026-12-31 23:59:00')).toEqual(new Date(2026, 11, 31));
    expect(dueDay('2026-12-31')).toEqual(new Date(2026, 11, 31));
    expect(dueDay('')).toBeNull();
    expect(dueDay(null)).toBeNull();
    expect(dueDay('2026-02-30')).toBeNull();
  });

  it('plans 9:00 three days before and on the due date', () => {
    const plan = planDueReminders([shipment()], new Set(), now);
    expect(plan.map(r => r.at)).toEqual([new Date(2026, 11, 28, 9), new Date(2026, 11, 31, 9)]);
    expect(plan.map(r => r.title)).toEqual(['Results due in 3 days', 'Results due today']);
    expect(plan[0].body).toBe('Submit results for Panel43-Screening by 31 Dec 2026.');
    expect(plan.every(r => r.route === SHIPMENTS_ROUTE)).toBeTrue();
  });

  it('skips reminders whose time has passed', () => {
    const plan = planDueReminders([shipment({ resultDueDate: '2026-12-06' })], new Set(), now);
    expect(plan.map(r => r.at)).toEqual([new Date(2026, 11, 6, 9)]);
    expect(planDueReminders([shipment({ resultDueDate: '2026-12-04' })], new Set(), now)).toEqual([]);
  });

  it('skips shipments that are responded, closed, finalized, unsent or have no due date', () => {
    const skipped = [
      shipment({ updatedOn: '2026-12-01 10:00:00' }),
      shipment({ responseSwitch: 'off' }),
      shipment({ status: 'finalized' }),
      shipment({ mapId: 7 }),
      shipment({ resultDueDate: '' }),
    ];
    expect(planDueReminders(skipped, new Set(['7']), now)).toEqual([]);
  });

  it('groups shipments that share a due date and counts the labs', () => {
    const plan = planDueReminders([
      shipment({ mapId: 1 }),
      shipment({ mapId: 2 }),
      shipment({ mapId: 3, shipmentCode: 'Panel43-Confirmation' }),
    ], new Set(), now);
    expect(plan.length).toBe(2);
    expect(plan[0].body).toBe('Submit results for Panel43-Confirmation and Panel43-Screening (3 labs) by 31 Dec 2026.');
    expect(new Set(plan.map(r => r.id)).size).toBe(2);
  });

  it('keeps only the earliest reminders', () => {
    const many = Array.from({ length: 80 }, (_, i) =>
      shipment({ mapId: i, resultDueDate: reminderTime(now, 10 + i).toISOString().slice(0, 10) }));
    const plan = planDueReminders(many, new Set(), now);
    expect(plan.length).toBe(MAX_REMINDERS - 1);
    expect(plan[0].at.getTime()).toBeLessThan(plan[plan.length - 1].at.getTime());
  });

  it('plans the results-not-sent reminder once, at the stored time', () => {
    const at = reminderTime(now, 1);
    expect(at).toEqual(new Date(2026, 11, 5, 9));
    const r = planUnsentReminder(2, at, now)!;
    expect(r.route).toBe(SYNC_ROUTE);
    expect(r.body).toContain('2 results are saved');
    expect(planUnsentReminder(1, at, now)!.body).toContain('1 result is saved');
    expect(planUnsentReminder(0, at, now)).toBeNull();
    expect(planUnsentReminder(2, at, new Date(2026, 11, 5, 10))).toBeNull();
  });
});
