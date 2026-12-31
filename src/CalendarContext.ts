import { createContext, useContext } from 'react';
import type { Dayjs } from 'dayjs';
import type { CalendarNavigation } from './useCalendarNavigation';
import type { DatePickerBaseProps, CalendarThemeProps } from './types';

export interface CalendarContextType
  extends DatePickerBaseProps, CalendarNavigation {
  locale: string | ILocale;
  displayFullDays: boolean;
  firstDayOfWeek: number;
  theme: CalendarThemeProps;
  timeDate: Dayjs; // Selected day or the bounded default for time editing.
  onSelectDate: (date: string) => void;
  onSelectDatePart: (
    part: 'year' | 'month' | 'date' | 'hour' | 'minute' | 'second',
    value: number
  ) => void;
}

const CalendarContext = createContext({} as CalendarContextType);

export const useCalendarContext = () => useContext(CalendarContext);

export default CalendarContext;
