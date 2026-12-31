import { getMonthDays } from '../src/utils';

const years = [1900, 1999, 2000, 2023, 2024, 2025, 2026, 2099];
const months = Array.from({ length: 12 }, (_, index) => index + 1);
const weekdays = [0, 1, 2, 3, 4, 5, 6];

function expectedGrid(
  year: number,
  month: number,
  firstDay: number,
  displayFullDays: boolean
) {
  const start = new Date(year, month - 1, 1);
  const offset = (start.getDay() - firstDay + 7) % 7;
  const lastDay = new Date(year, month, 0).getDate();
  const length = displayFullDays
    ? Math.max(5, Math.ceil((offset + lastDay) / 7)) * 7
    : offset + lastDay;

  return Array.from({ length }, (_, index) => {
    if (!displayFullDays && index < offset) return null;
    const date = new Date(year, month - 1, 1 - offset + index);
    const day = date.getDate();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return {
      date: `${date.getFullYear()}-${mm}-${dd}`,
      day,
      text: String(day),
      isCurrentMonth: date.getMonth() === month - 1,
      dayOfMonth: index + 1,
      disabled: false,
    };
  });
}

describe.each(years)('year %i', (year) => {
  describe.each(months)('month %i', (month) => {
    describe.each(weekdays)('week starts on %i', (firstDay) => {
      test.each([false, true])('displayFullDays=%s', (displayFullDays) => {
        const grid = getMonthDays(
          new Date(year, month - 1, 15),
          displayFullDays,
          undefined,
          undefined,
          firstDay
        );

        expect(grid).toStrictEqual(
          expectedGrid(year, month, firstDay, displayFullDays)
        );
      });
    });
  });
});
