const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export const formatDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));
export const formatTime = (slot: { startTime: string; endTime: string }) => `${slot.startTime}–${slot.endTime}`;
