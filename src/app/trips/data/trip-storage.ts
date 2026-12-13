import { EXPENSE_CATEGORIES, MAX_BUDGET_AMOUNT } from '../trip-budget/trip-budget.constants';
import type { StorageSnapshot } from './trip.models';

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function strings(value: Record<string, unknown>, keys: string[]): boolean {
  return keys.every((key) => typeof value[key] === 'string');
}

function date(value: unknown): boolean {
  return (
    value === '' ||
    (typeof value === 'string' &&
      /^\d{4,}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)))
  );
}

function time(value: unknown): boolean {
  return value === '' || (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
}

function localDateTime(value: unknown): boolean {
  if (value === '') return true;
  if (typeof value !== 'string') return false;
  const [day, clock, extra] = value.split('T');
  return Boolean(day && clock && extra === undefined && date(day) && time(clock));
}

function nullableNumber(value: unknown): boolean {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0);
}

function coordinates(point: unknown): boolean {
  return (
    point === null ||
    (record(point) &&
      typeof point['latitude'] === 'number' &&
      Math.abs(point['latitude']) <= 90 &&
      typeof point['longitude'] === 'number' &&
      Math.abs(point['longitude']) <= 180)
  );
}

function place(value: unknown): boolean {
  return record(value) && strings(value, ['name', 'timeZone']) && coordinates(value['coordinates']);
}

function activity(value: unknown): boolean {
  return (
    record(value) &&
    strings(value, [
      'id',
      'name',
      'location',
      'notes',
      'currency',
      'reservationDetails',
      'reservationUrl',
    ]) &&
    /^[A-Z]{3}$/.test(String(value['currency'])) &&
    (value['coordinates'] === undefined || coordinates(value['coordinates'])) &&
    (value['hike'] === undefined ||
      (record(value['hike']) && strings(value['hike'], ['catalogId', 'sourceUrl']))) &&
    date(value['date']) &&
    time(value['startTime']) &&
    nullableNumber(value['cost']) &&
    nullableNumber(value['durationMinutes'])
  );
}

function stop(value: unknown): boolean {
  return (
    record(value) &&
    typeof value['id'] === 'string' &&
    place(value['place']) &&
    date(value['arrivalDate']) &&
    date(value['departureDate']) &&
    Array.isArray(value['activities']) &&
    value['activities'].every(activity)
  );
}

function leg(value: unknown): boolean {
  return (
    record(value) &&
    strings(value, ['id', 'flightNumber']) &&
    (value['mode'] === 'drive' || value['mode'] === 'flight') &&
    (value['origin'] === null || place(value['origin'])) &&
    stop(value['destination']) &&
    localDateTime(value['departure']) &&
    localDateTime(value['arrival']) &&
    Array.isArray(value['stops']) &&
    value['stops'].every(stop)
  );
}

function money(value: Record<string, unknown>): boolean {
  return (
    typeof value['currency'] === 'string' &&
    /^[A-Z]{3}$/.test(value['currency']) &&
    typeof value['amount'] === 'number' &&
    value['amount'] >= 0 &&
    value['amount'] <= MAX_BUDGET_AMOUNT
  );
}

function expense(value: unknown): boolean {
  return (
    record(value) &&
    money(value) &&
    strings(value, ['id', 'name', 'category']) &&
    Object.hasOwn(EXPENSE_CATEGORIES, String(value['category']))
  );
}

function trip(value: unknown): boolean {
  return (
    record(value) &&
    strings(value, ['id', 'title', 'notes']) &&
    date(value['startDate']) &&
    date(value['endDate']) &&
    Array.isArray(value['legs']) &&
    value['legs'].every(leg) &&
    (value['expenses'] === undefined ||
      (Array.isArray(value['expenses']) && value['expenses'].every(expense))) &&
    (value['budgetTarget'] == null ||
      (record(value['budgetTarget']) && money(value['budgetTarget'])))
  );
}

export function parseSnapshot(raw: string): StorageSnapshot {
  const snapshot: unknown = JSON.parse(raw);
  if (
    !record(snapshot) ||
    snapshot['version'] !== 1 ||
    !Array.isArray(snapshot['trips']) ||
    !snapshot['trips'].every(trip)
  ) {
    throw new Error('Invalid saved trips');
  }
  return snapshot as unknown as StorageSnapshot;
}
