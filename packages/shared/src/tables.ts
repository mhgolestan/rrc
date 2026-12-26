import type { Table } from './types.ts';

/** A Party fits a Table when the table's Seats are at least the party size. */
export function tableFits(table: Pick<Table, 'seats'>, partySize: number): boolean {
  return table.seats >= partySize;
}

/** The smallest Table that fits the Party, ties broken by table id. Tables are never combined. */
export function smallestFittingTable<T extends Pick<Table, 'id' | 'seats'>>(
  tables: T[],
  partySize: number,
): T | undefined {
  return tables
    .filter((t) => tableFits(t, partySize))
    .sort((a, b) => a.seats - b.seats || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];
}
