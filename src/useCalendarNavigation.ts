import { useCallback, useState } from 'react';
import type { Dayjs } from 'dayjs';
import type { CalendarViews } from './enums';
import { clampDate, YEAR_PAGE_SIZE } from './utils';

type Page = {
  visibleMonth: Dayjs;
  calendarView: CalendarViews;
  yearOffset: number;
};

type NavigationOptions = {
  initialDate: Dayjs;
  initialView: CalendarViews;
  canEditTime: boolean;
  minDate?: Dayjs;
  maxDate?: Dayjs;
};

export function useCalendarNavigation({
  initialDate,
  initialView,
  canEditTime,
  minDate,
  maxDate,
}: NavigationOptions) {
  const [page, setPage] = useState<Page>(() => ({
    visibleMonth: initialDate.startOf('month'),
    calendarView: initialView === 'time' && !canEditTime ? 'day' : initialView,
    yearOffset: 0,
  }));

  // Leave time before the header and grid render. Keep the browsed month
  // unless every day in it is outside the new calendar's bounds.
  if (!canEditTime && page.calendarView === 'time') {
    const month = clampDate(page.visibleMonth, minDate, maxDate);
    setPage({
      ...page,
      calendarView: 'day',
      visibleMonth: month.startOf('month'),
    });
  }

  // Follow an external selection even when the year panel is open.
  const focusDate = useCallback((date: Dayjs) => {
    setPage((prev) => {
      if (!prev.yearOffset && prev.visibleMonth.isSame(date, 'month'))
        return prev;
      return { ...prev, visibleMonth: date.startOf('month'), yearOffset: 0 };
    });
  }, []);

  function toggleView(view: Exclude<CalendarViews, 'day'>) {
    setPage((prev) => ({
      ...prev,
      calendarView: prev.calendarView === view ? 'day' : view,
      yearOffset: 0,
    }));
  }

  function movePage(direction: -1 | 1) {
    setPage((prev) => {
      if (prev.calendarView === 'time') return prev;
      if (prev.calendarView === 'year') {
        return {
          ...prev,
          yearOffset: prev.yearOffset + direction * YEAR_PAGE_SIZE,
        };
      }
      const unit = prev.calendarView === 'day' ? 'month' : 'year';
      return { ...prev, visibleMonth: prev.visibleMonth.add(direction, unit) };
    });
  }

  function selectPage(part: 'month' | 'year', value: number) {
    setPage((prev) => {
      const target = prev.visibleMonth[part](value);
      return {
        visibleMonth: clampDate(target, minDate, maxDate).startOf('month'),
        calendarView: 'day',
        yearOffset: 0,
      };
    });
  }

  return {
    focusDate,
    visibleMonth: page.visibleMonth,
    calendarView: page.calendarView,
    yearPage: page.visibleMonth.year() + page.yearOffset,
    toggleView,
    movePage,
    selectPage,
  };
}

export type CalendarNavigation = Omit<
  ReturnType<typeof useCalendarNavigation>,
  'focusDate'
>;
