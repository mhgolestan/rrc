import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SlotPicker } from './SlotPicker.tsx';

const slots = [
  { startsAt: '2026-12-04T18:00:00.000Z', endsAt: '2026-12-04T19:30:00.000Z', tablesOpen: 3 },
  { startsAt: '2026-12-04T18:15:00.000Z', endsAt: '2026-12-04T19:45:00.000Z', tablesOpen: 1 },
];

describe('SlotPicker', () => {
  it("lists each slot in the restaurant's local time", () => {
    render(<SlotPicker slots={slots} timeZone="Europe/Paris" pending={null} onPick={() => {}} />);
    expect(screen.getByRole('button', { name: /7:00 PM/ })).toHaveTextContent('3 tables');
    expect(screen.getByRole('button', { name: /7:15 PM/ })).toHaveTextContent('1 table left');
  });

  it('calls onPick with the slot', async () => {
    const onPick = vi.fn();
    render(<SlotPicker slots={slots} timeZone="Europe/Paris" pending={null} onPick={onPick} />);
    await userEvent.click(screen.getByRole('button', { name: /7:15 PM/ }));
    expect(onPick).toHaveBeenCalledWith(slots[1]);
  });

  it('disables every slot while one is being booked', () => {
    render(
      <SlotPicker
        slots={slots}
        timeZone="Europe/Paris"
        pending={slots[0]!.startsAt}
        onPick={() => {}}
      />,
    );
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
  });
});
