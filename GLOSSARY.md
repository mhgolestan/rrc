# RRC

The Restaurant Reservation Company: diners book a **Table** at a restaurant for a **Party**.

## Language

**Table**:
A single piece of seating at a restaurant that holds one **Party** at a time. Tables are never combined.
_Avoid_: Booth, spot

**Seats**:
The number of people one **Table** can hold.
_Avoid_: Capacity, covers

**Party**:
The group of diners a reservation is for, counted in people.
_Avoid_: Group, guests, headcount

**Large party**:
A **Party** bigger than the **Seats** of the largest **Table** at that restaurant, so no **Table** can hold it. It is a property of a restaurant and a party size together, not a fixed number.
_Avoid_: Big group, oversized booking
