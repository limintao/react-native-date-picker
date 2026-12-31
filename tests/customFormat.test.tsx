import { fireEvent, render, screen } from '@testing-library/react-native';
import dayjs from 'dayjs';
import DateTimePicker from '../src';
import type { DateType } from '../src';

const format = 'DD/MM/YYYY';

function day(name: string) {
  return screen.getByRole('button', { name });
}

const selected = { backgroundColor: '#0047FF' };

function scrollToDay(value: number) {
  const item = screen.getByText(String(value));
  const end = { nativeEvent: { contentOffset: { y: (value - 1) * 44 } } };
  fireEvent(item, 'scrollBeginDrag');
  fireEvent(item, 'scrollEndDrag', end);
  fireEvent(item, 'momentumScrollEnd', end);
}

describe.each([false, true])('with controlled feedback: %s', (controlled) => {
  test('multiple removes the second press without reparsing formatted dates', () => {
    const onChange = jest.fn();
    const picker = (dates: DateType[]) => (
      <DateTimePicker
        mode="multiple"
        format={format}
        dates={dates}
        onChange={onChange}
      />
    );
    const { rerender } = render(picker(['04/01/2024']));

    fireEvent.press(day('15'));
    if (controlled) rerender(picker(onChange.mock.lastCall![0].dates));
    expect(day('15')).toHaveStyle(selected);
    fireEvent.press(day('15'));
    if (controlled) rerender(picker(onChange.mock.lastCall![0].dates));

    expect(onChange.mock.calls).toStrictEqual([
      [
        {
          mode: 'multiple',
          change: 'added',
          datePressed: '15/01/2024',
          dates: ['04/01/2024', '15/01/2024'],
        },
      ],
      [
        {
          mode: 'multiple',
          change: 'removed',
          datePressed: '15/01/2024',
          dates: ['04/01/2024'],
        },
      ],
    ]);
    expect(day('4')).toHaveStyle(selected);
    expect(day('15')).not.toHaveStyle(selected);
  });

  test('range keeps both January endpoints after consecutive presses', () => {
    const onChange = jest.fn();
    const picker = (startDate?: DateType, endDate?: DateType) => (
      <DateTimePicker
        mode="range"
        format={format}
        minDate="2024-01-01"
        maxDate="2024-01-31"
        startDate={startDate}
        endDate={endDate}
        onChange={onChange}
      />
    );
    const { rerender } = render(picker());
    for (const name of ['15', '20']) {
      fireEvent.press(day(name));
      const { startDate, endDate } = onChange.mock.lastCall![0];
      if (controlled) rerender(picker(startDate, endDate));
    }
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate: '15/01/2024', endDate: undefined }],
      [{ mode: 'range', startDate: '15/01/2024', endDate: '20/01/2024' }],
    ]);
    expect(day('15')).toHaveStyle(selected);
    expect(day('20')).toHaveStyle(selected);
  });

  test('single reads 04/01 as January 4 and preserves time across clicks', () => {
    const onChange = jest.fn();
    const picker = (date: DateType) => (
      <DateTimePicker
        mode="single"
        timePicker
        format="DD/MM/YYYY HH:mm:ss"
        date={date}
        onChange={onChange}
      />
    );
    const { rerender } = render(picker('04/01/2024 12:34:56'));
    expect(day('4')).toHaveStyle(selected);
    for (const name of ['15', '20']) {
      fireEvent.press(day(name));
      if (controlled) rerender(picker(onChange.mock.lastCall![0].date));
      expect(day(name)).toHaveStyle(selected);
    }
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '15/01/2024 12:34:56' }],
      [{ mode: 'single', date: '20/01/2024 12:34:56' }],
    ]);
  });

  test('wheel accepts the leap day and the next scroll', () => {
    const onChange = jest.fn();
    const picker = (date: DateType) => (
      <DateTimePicker
        mode="wheel"
        columns={['day']}
        date={date}
        format="DD/MM/YYYY HH:mm:ss"
        onChange={onChange}
      />
    );
    const { rerender } = render(picker('28/02/2024 12:34:56'));
    expect(screen.queryByText('30')).toBeNull();
    for (const value of [29, 15]) {
      scrollToDay(value);
      if (controlled) rerender(picker(onChange.mock.lastCall![0].date));
    }
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'wheel', date: '29/02/2024 12:34:56' }],
      [{ mode: 'wheel', date: '15/02/2024 12:34:56' }],
    ]);
  });
});

test('single accepts updated bounds and clearing without emitting a change', () => {
  const onChange = jest.fn();
  const picker = (date: DateType, maxDate: string) => (
    <DateTimePicker
      mode="single"
      format={format}
      minDate="04/01/2024"
      maxDate={maxDate}
      date={date}
      onChange={onChange}
    />
  );
  const { rerender } = render(picker('2023-12-31', '15/01/2024'));
  expect(day('4')).toHaveStyle(selected);
  expect(day('3')).toBeDisabled();
  expect(day('16')).toBeDisabled();
  rerender(picker('2024-03-01', '29/02/2024'));
  expect(day('29')).toHaveStyle(selected);
  rerender(picker(null, '29/02/2024'));
  expect(day('29')).not.toHaveStyle(selected);
  expect(onChange).not.toHaveBeenCalled();
});

test('multiple skips invalid and empty inputs without guessing or rolling dates over', () => {
  const onChange = jest.fn();
  const dates = [
    new Date(2024, 0, 4),
    '01/13/2024',
    '29/02/2023',
    '2024-02-31',
    '4/1/2024',
    undefined,
    null,
    '',
    dayjs('2024-01-12'),
    '2024-01-20T10:30:00',
  ];
  const { rerender } = render(
    <DateTimePicker
      mode="multiple"
      dates={dates}
      format={format}
      onChange={onChange}
    />
  );
  fireEvent.press(day('15'));
  expect(onChange.mock.calls).toStrictEqual([
    [
      {
        mode: 'multiple',
        change: 'added',
        datePressed: '15/01/2024',
        dates: ['04/01/2024', '12/01/2024', '15/01/2024', '20/01/2024'],
      },
    ],
  ]);
  rerender(
    <DateTimePicker
      mode="multiple"
      dates={[]}
      format={format}
      onChange={onChange}
    />
  );
  expect(day('4')).not.toHaveStyle(selected);
  expect(day('15')).not.toHaveStyle(selected);
});

test('zero milliseconds and an ISO instant select the same local day', () => {
  const localDay = String(new Date(0).getDate());
  const { rerender } = render(
    <DateTimePicker mode="single" format={format} date={0} />
  );
  expect(day(localDay)).toHaveStyle(selected);
  rerender(
    <DateTimePicker
      mode="single"
      format={format}
      date="1970-01-01T02:00:00+02:00"
    />
  );
  expect(day(localDay)).toHaveStyle(selected);
});

test.each(['range', 'multiple'] as const)(
  '%s displays a new month supplied by the parent and clears the selection',
  (mode) => {
    const picker = (value?: string) =>
      mode === 'range' ? (
        <DateTimePicker mode="range" format={format} startDate={value} />
      ) : (
        <DateTimePicker
          mode="multiple"
          format={format}
          dates={value ? [value] : []}
        />
      );
    const { rerender } = render(picker('2024-01-04'));
    rerender(picker('29/02/2024'));
    expect(day('29')).toHaveStyle(selected);
    rerender(picker());
    expect(day('29')).not.toHaveStyle(selected);
  }
);

test.each(['YYYY-MM', 'HH:mm'])(
  'partial format %s only changes the output',
  (partial) => {
    const onChange = jest.fn();
    render(
      <DateTimePicker
        mode="multiple"
        dates={['2024-01-04']}
        format={partial}
        onChange={onChange}
      />
    );
    fireEvent.press(day('15'));
    fireEvent.press(day('15'));
    const value = partial === 'YYYY-MM' ? '2024-01' : '00:00';
    expect(onChange.mock.lastCall).toStrictEqual([
      {
        mode: 'multiple',
        change: 'removed',
        datePressed: value,
        dates: [value],
      },
    ]);
    expect(day('4')).toHaveStyle(selected);
  }
);
