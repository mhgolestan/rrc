import type { TimeSlot } from '@rrc/shared';
import { formatSlotTime } from '../lib/format.ts';

type Props = {
  slots: TimeSlot[];
  timeZone: string;
  /** startsAt of the slot being booked, if any */
  pending: string | null;
  onPick: (slot: TimeSlot) => void;
};

export function SlotPicker({ slots, timeZone, pending, onPick }: Props) {
  return (
    <ul className="slot-grid" aria-label="Available times">
      {slots.map((slot) => (
        <li key={slot.startsAt}>
          <button
            type="button"
            className="slot"
            disabled={pending !== null}
            aria-busy={pending === slot.startsAt}
            onClick={() => onPick(slot)}
          >
            <span className="slot-time">{formatSlotTime(slot.startsAt, timeZone)}</span>
            <span className="slot-tables">
              {slot.tablesOpen === 1 ? '1 table left' : `${slot.tablesOpen} tables`}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
