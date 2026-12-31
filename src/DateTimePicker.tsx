import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import localeData from 'dayjs/plugin/localeData';
import relativeTime from 'dayjs/plugin/relativeTime';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import 'dayjs/locale/zh-cn';
import {
  CALENDAR_FORMAT,
  getEndOfDay,
  getStartOfDay,
  areDatesOnSameDay,
  clampDate,
  parseDateBoundary,
  parseDateInput,
} from './utils';
import CalendarContext, { type CalendarContextType } from './CalendarContext';
import { useCalendarNavigation } from './useCalendarNavigation';
import type {
  DateType,
  DatePickerBaseProps,
  CalendarThemeProps,
  HeaderProps,
  SingleChange,
  RangeChange,
  MultiChange,
} from './types';
import Calendar from './components/Calendar';
import DatePicker from './components/DatePicker';

dayjs.extend(utc);
dayjs.extend(localeData);
dayjs.extend(relativeTime);
dayjs.extend(localizedFormat);

type DatePickerCommonProps = Omit<DatePickerBaseProps, 'mode' | 'onChange'>;

export interface DatePickerSingleProps
  extends CalendarThemeProps, HeaderProps, DatePickerCommonProps {
  mode: 'single';
  columns?: never;
  date?: DateType;
  onChange?: SingleChange;
}

export interface DatePickerRangeProps
  extends CalendarThemeProps, HeaderProps, DatePickerCommonProps {
  mode: 'range';
  columns?: never;
  startDate?: DateType;
  endDate?: DateType;
  onChange?: RangeChange;
}

export interface DatePickerMultipleProps
  extends CalendarThemeProps, HeaderProps, DatePickerCommonProps {
  mode: 'multiple';
  columns?: never;
  dates?: DateType[];
  onChange?: MultiChange;
}

export interface DatePickerWheelProps
  extends CalendarThemeProps, HeaderProps, DatePickerCommonProps {
  mode: 'wheel';
  date?: DateType;
  onChange?: SingleChange;
}

const DateTimePicker: React.FC<
  | DatePickerSingleProps
  | DatePickerRangeProps
  | DatePickerMultipleProps
  | DatePickerWheelProps
> = (props) => {
  const {
    mode = 'single',
    locale = 'zh-cn',
    displayFullDays = false,
    timePicker = false,
    firstDayOfWeek,
    buttonPrevIcon,
    buttonNextIcon,
    minDate: suppliedMinDate,
    maxDate: suppliedMaxDate,
    date,
    startDate,
    endDate,
    dates,
    format = CALENDAR_FORMAT,
    onChange,
    initialView = 'day',
    height,
    containerStyle,
    columns = ['year', 'month', 'day'],
    ...rest
  } = props;
  dayjs.locale(locale);

  const { minDate, maxDate } = useMemo(
    () => ({
      minDate:
        parseDateBoundary(suppliedMinDate, format) ??
        (mode === 'wheel' ? dayjs('1900-01-01') : undefined),
      maxDate:
        parseDateBoundary(suppliedMaxDate, format) ??
        (mode === 'wheel' ? dayjs('2099-12-31').endOf('day') : undefined),
    }),
    [suppliedMinDate, suppliedMaxDate, format, mode]
  );

  const firstDay = useMemo(
    () =>
      firstDayOfWeek && firstDayOfWeek > 0 && firstDayOfWeek <= 6
        ? firstDayOfWeek
        : 0,
    [firstDayOfWeek]
  );

  const { input, dateValue } = useMemo(() => {
    const parsed =
      mode === 'single' || mode === 'wheel'
        ? parseDateInput(date, format)
        : undefined;
    const suppliedDate =
      mode === 'single' && !timePicker ? parsed?.startOf('day') : parsed;
    const bounded = (parsed?: dayjs.Dayjs) =>
      parsed && clampDate(parsed, minDate, maxDate);
    const single = bounded(suppliedDate);
    const start =
      mode === 'range' ? bounded(parseDateInput(startDate, format)) : undefined;
    const end =
      mode === 'range' ? bounded(parseDateInput(endDate, format)) : undefined;
    const multiple =
      mode === 'multiple'
        ? (dates ?? [])
            .map((value) => parseDateInput(value, format))
            .filter(dayjs.isDayjs)
        : [];
    return {
      // Compare before clamping: a new limit is not a parent edit. Keep explicit clears distinct.
      dateValue: suppliedDate?.valueOf() ?? date,
      input: {
        mode,
        date: single,
        startDate: start,
        endDate: end,
        dates: multiple,
        timeDate: single ?? start ?? clampDate(multiple[0], minDate, maxDate),
      },
    };
  }, [
    mode,
    date,
    startDate,
    endDate,
    dates,
    format,
    timePicker,
    minDate,
    maxDate,
  ]);

  const canEditTime = mode === 'single' && timePicker;
  const { focusDate, ...navigation } = useCalendarNavigation({
    initialDate: input.timeDate,
    initialView,
    canEditTime,
    minDate,
    maxDate,
  });

  const [selection, setSelection] = useState(input);
  // Render the new mode with its own selection from the first layout.
  if (selection.mode !== mode) {
    setSelection(input);
    if (mode !== 'wheel') {
      const first = input.date ?? input.startDate ?? input.dates[0];
      focusDate(
        first
          ? input.timeDate
          : clampDate(navigation.visibleMonth, minDate, maxDate)
      );
    }
  }

  const previousDateValue = useRef(dateValue);
  // Consecutive wheel events can arrive before React renders the first edit.
  const latest = useRef(input);
  const saveSelection = useCallback((next: typeof input) => {
    latest.current = next;
    setSelection(next);
  }, []);

  useLayoutEffect(() => {
    const previous = latest.current;
    const dateChanged = previousDateValue.current !== dateValue;
    previousDateValue.current = dateValue;
    if (previous === input) return;
    if (previous.mode !== mode) {
      latest.current = input;
      return;
    }

    let next = input;
    if (mode === 'single' || mode === 'wheel') {
      // New bounds constrain the local edit, but do not restart the clock.
      // Clearing a single date explicitly starts a new default at that instant.
      if (!dateChanged || (mode === 'wheel' && !input.date)) {
        const timeDate = clampDate(previous.timeDate, minDate, maxDate);
        next = {
          ...input,
          date: previous.date && timeDate,
          timeDate,
        };
      }
      // A controlled echo already matches the edit applied in the event handler.
      if (
        next.date?.valueOf() === previous.date?.valueOf() &&
        next.timeDate.valueOf() === previous.timeDate.valueOf()
      )
        return;
    }

    // Parent feedback for a time edit or an existing range keeps the page open.
    const first = next.date ?? next.startDate ?? next.dates[0];
    const previousFirst =
      previous.date ?? previous.startDate ?? previous.dates[0];
    if (mode !== 'wheel' && first && !areDatesOnSameDay(first, previousFirst)) {
      focusDate(next.timeDate);
    }
    saveSelection(next);
  }, [input, dateValue, mode, minDate, maxDate, focusDate, saveSelection]);

  const commitSingleDate = useCallback(
    (datetime: dayjs.Dayjs, source: 'day' | 'wheel') => {
      const next = clampDate(datetime, minDate, maxDate);
      // Several columns may settle against the same limit before the next render.
      if (
        source === 'wheel' &&
        next.valueOf() === latest.current.timeDate.valueOf()
      )
        return;
      saveSelection({ ...latest.current, date: next, timeDate: next });
      if (mode === 'single' || mode === 'wheel')
        (onChange as SingleChange)?.({ mode, date: next.format(format) });
    },
    [minDate, maxDate, mode, onChange, format, saveSelection]
  );

  const onSelectDatePart = useCallback<CalendarContextType['onSelectDatePart']>(
    (part, value) => {
      commitSingleDate(latest.current.timeDate[part](value), 'wheel');
    },
    [commitSingleDate]
  );

  const onSelectDate = useCallback(
    (datetime: string) => {
      if (mode === 'single') {
        const time = latest.current.timeDate;
        const newDate = timePicker
          ? dayjs(datetime)
              .hour(time.hour())
              .minute(time.minute())
              .second(time.second())
          : getStartOfDay(datetime);
        focusDate(newDate);
        commitSingleDate(newDate, 'day');
      } else if (mode === 'range') {
        const { startDate, endDate } = latest.current;
        const newDate = getStartOfDay(datetime);
        let start = newDate;
        let end = endDate?.endOf('day');
        if (
          !startDate ||
          areDatesOnSameDay(newDate, startDate) ||
          areDatesOnSameDay(newDate, endDate)
        ) {
          end = undefined;
        } else if (newDate.isBefore(startDate)) {
          end = end ?? getEndOfDay(startDate);
        } else if (!endDate || newDate.isAfter(endDate)) {
          start = getStartOfDay(startDate);
          end = getEndOfDay(newDate);
        }

        saveSelection({ ...latest.current, startDate: start, endDate: end });
        (onChange as RangeChange)?.({
          mode,
          startDate: start.format(format),
          endDate: end?.format(format),
        });
      } else if (mode === 'multiple') {
        const { dates } = latest.current;
        const newDate = getStartOfDay(datetime);

        const exists = dates.some((d) => areDatesOnSameDay(d, newDate));
        const newDates = exists
          ? dates.filter((d) => !areDatesOnSameDay(d, newDate))
          : [...dates, newDate];
        newDates.sort((a, b) => a.valueOf() - b.valueOf());

        saveSelection({ ...latest.current, dates: newDates });
        (onChange as MultiChange)?.({
          mode,
          dates: newDates.map((d) => d.format(format)),
          datePressed: newDate.format(format),
          change: exists ? 'removed' : 'added',
        });
      }
    },
    [
      format,
      mode,
      timePicker,
      onChange,
      commitSingleDate,
      focusDate,
      saveSelection,
    ]
  );

  const value: CalendarContextType = {
    ...navigation,
    ...selection,
    onSelectDate,
    onSelectDatePart,
    columns,
    mode,
    locale,
    timePicker: canEditTime,
    minDate,
    maxDate,
    displayFullDays,
    firstDayOfWeek: firstDay,
    height,
    theme: { selectedItemColor: '#0047FF', ...rest },
  };

  return (
    <CalendarContext.Provider value={value}>
      {mode !== 'wheel' ? (
        <Calendar
          buttonPrevIcon={buttonPrevIcon}
          buttonNextIcon={buttonNextIcon}
          height={height}
          containerStyle={containerStyle}
        />
      ) : (
        <DatePicker height={height} containerStyle={containerStyle} />
      )}
    </CalendarContext.Provider>
  );
};

export default memo(DateTimePicker);
