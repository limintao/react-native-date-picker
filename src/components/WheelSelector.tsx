import { useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { useCalendarContext } from '../CalendarContext';
import {
  getParsedDate,
  getDaysNumInMonth,
  getTimeRange,
  clampDate,
} from '../utils';
import Wheel from './WheelPicker/Wheel';
import { OrderedDateParts } from '../types';

function createNumberList(start: number, end: number, first: number = 1) {
  return new Array(Math.max(0, end - start)).fill(0).map((_, index) => ({
    value: index + first + start,
    text: String(index + first + start).padStart(2, '0'),
  }));
}

type TimePart = 'hour' | 'minute' | 'second';

function TimeWheel({ type }: { type: TimePart }) {
  const { timeDate, minDate, maxDate, onSelectDatePart } = useCalendarContext();
  const [start, end] = getTimeRange(timeDate, minDate, maxDate, type);
  const items = useMemo(() => createNumberList(start, end, 0), [start, end]);
  return (
    <Wheel
      value={timeDate[type]()}
      items={items}
      circular={items.length === (type === 'hour' ? 24 : 60)}
      onChange={(value) => onSelectDatePart(type, value)}
    />
  );
}

function DateWheel({ type }: { type: Exclude<OrderedDateParts, TimePart> }) {
  const {
    timeDate,
    onSelectDatePart,
    minDate: minBoundary,
    maxDate: maxBoundary,
  } = useCalendarContext();
  const minDate = minBoundary ?? '1900-01-01 00:00:00';
  const maxDate = maxBoundary ?? '2099-12-31 23:59:59.999';
  const effectiveDate = useMemo(
    () => clampDate(timeDate, minDate, maxDate),
    [timeDate, minDate, maxDate]
  );
  const { year, month } = getParsedDate(effectiveDate);

  const { year: startYear, month: startMonth } = getParsedDate(minDate);
  const { year: endYear, month: endMonth } = getParsedDate(maxDate);
  const years = useMemo(
    () => createNumberList(startYear - 1, endYear),
    [startYear, endYear]
  );
  const months = useMemo(
    () =>
      createNumberList(
        startYear === year ? startMonth : 0,
        endYear === year ? endMonth + 1 : 12
      ),
    [endMonth, endYear, startMonth, startYear, year]
  );

  const days = useMemo(
    () => getDaysNumInMonth(year, month + 1, minDate, maxDate),
    [year, month, minDate, maxDate]
  );

  if (type === 'year')
    return (
      <Wheel
        value={year}
        items={years}
        onChange={(value) => onSelectDatePart('year', value)}
      />
    );
  if (type === 'month')
    return (
      <Wheel
        value={month + 1}
        items={months}
        onChange={(value) => onSelectDatePart('month', value - 1)}
      />
    );
  return (
    <Wheel
      value={effectiveDate.date()}
      items={days}
      onChange={(value) => onSelectDatePart('date', value)}
    />
  );
}

function WheelSelector({ type }: { type: OrderedDateParts }) {
  return (
    <View style={styles.wheelContainer}>
      {type === 'hour' || type === 'minute' || type === 'second' ? (
        <TimeWheel type={type} />
      ) : (
        <DateWheel type={type} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wheelContainer: {
    flex: 1,
  },
});

export default WheelSelector;
