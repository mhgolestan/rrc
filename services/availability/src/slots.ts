import {
  addMinutes,
  clockTime,
  minutesSinceMidnight,
  weekdayOf,
  zonedTimeToUtc,
  type OpeningHours,
  type RestaurantWithHours,
} from '@rrc/shared';

export type SlotTime = {
  startsAt: string;
  endsAt: string;
};

/** The opening hours that apply on a calendar date, or undefined if the restaurant is closed. */
export function hoursOn(restaurant: RestaurantWithHours, date: string): OpeningHours | undefined {
  return restaurant.hours.find((hours) => hours.weekday === weekdayOf(date));
}

/**
 * Every time a seating could start on `date`, as UTC instants.
 *
 * Slots are generated in the restaurant's own time zone: the first starts at opening
 * time, then one every `slotMinutes`, and the last one starts early enough to finish
 * a full `seatingMinutes` seating by closing time. Each local time is converted to UTC
 * on its own, so a DST change on `date` moves the UTC times, not the local ones.
 */
export function generateSlotTimes(restaurant: RestaurantWithHours, date: string): SlotTime[] {
  const hours = hoursOn(restaurant, date);
  if (!hours) return [];

  const firstSeating = minutesSinceMidnight(hours.opens);
  const lastSeating = minutesSinceMidnight(hours.closes) - restaurant.seatingMinutes;

  const slots: SlotTime[] = [];
  for (let minute = firstSeating; minute <= lastSeating; minute += restaurant.slotMinutes) {
    const startsAt = zonedTimeToUtc(date, clockTime(minute), restaurant.timeZone);
    slots.push({
      startsAt: startsAt.toISOString(),
      endsAt: addMinutes(startsAt, restaurant.seatingMinutes),
    });
  }
  return slots;
}
