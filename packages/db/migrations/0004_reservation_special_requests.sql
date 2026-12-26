-- Free-text note from the diner (high chair, allergy, ...). NULL when there is none.
ALTER TABLE reservations ADD COLUMN special_requests TEXT;
