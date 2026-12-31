import { fireEvent, render, screen } from '@testing-library/react-native';
import DateTimePicker from '../src';

function pressDay(day: string) {
  fireEvent.press(screen.getByRole('button', { name: day }));
}

test('single selects the leap day at midnight', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker
      mode="single"
      date="2024-02-01"
      selectedItemColor="#123456"
      onChange={onChange}
    />
  );

  pressDay('29');

  expect(screen.getByRole('button', { name: '29' })).toHaveStyle({
    backgroundColor: '#123456',
  });
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-02-29 00:00:00' }],
  ]);
});

test('range reports the start and then the inclusive end of the interval', () => {
  jest.useFakeTimers({ now: new Date(2024, 1, 1, 12) });
  try {
    const onChange = jest.fn();
    render(<DateTimePicker mode="range" onChange={onChange} />);

    pressDay('10');
    pressDay('15');

    expect(onChange.mock.calls).toStrictEqual([
      [
        {
          mode: 'range',
          startDate: '2024-02-10 00:00:00',
          endDate: undefined,
        },
      ],
      [
        {
          mode: 'range',
          startDate: '2024-02-10 00:00:00',
          endDate: '2024-02-15 23:59:59',
        },
      ],
    ]);
  } finally {
    jest.useRealTimers();
  }
});

describe('range selection with today on December 31', () => {
  const startDate = '2026-12-20 00:00:00';
  const endDate = '2026-12-31 23:59:59';

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 31, 12) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function renderRange(start?: string, end?: string | null) {
    const onChange = jest.fn();
    render(
      <DateTimePicker
        mode="range"
        startDate={start}
        endDate={end}
        onChange={onChange}
      />
    );
    return onChange;
  }

  test('keeps the start when selecting today as the end', () => {
    const onChange = renderRange();

    pressDay('20');
    pressDay('31');

    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate, endDate: undefined }],
      [{ mode: 'range', startDate, endDate }],
    ]);
  });

  test('accepts today when the supplied end is null', () => {
    const onChange = renderRange(startDate, null);

    pressDay('31');

    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate, endDate }],
    ]);
  });

  test('accepts an end before today', () => {
    const onChange = renderRange(startDate);

    pressDay('30');

    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate, endDate: '2026-12-30 23:59:59' }],
    ]);
  });

  test('orders the endpoints when selecting backwards from today', () => {
    const onChange = renderRange(endDate);

    pressDay('20');

    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate, endDate }],
    ]);
  });

  test.each(['20', '31'])('restarts on repeated endpoint %s', (day) => {
    const onChange = renderRange(startDate, endDate);

    pressDay(day);

    const newStart = `2026-12-${day} 00:00:00`;
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate: newStart, endDate: undefined }],
    ]);
  });
});

test('multiple removes a repeated selection and keeps the other dates', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker
      mode="multiple"
      dates={['2024-02-20']}
      onChange={onChange}
    />
  );

  pressDay('15');
  pressDay('15');

  expect(onChange.mock.calls).toStrictEqual([
    [
      {
        mode: 'multiple',
        change: 'added',
        datePressed: '2024-02-15 00:00:00',
        dates: ['2024-02-15 00:00:00', '2024-02-20 00:00:00'],
      },
    ],
    [
      {
        mode: 'multiple',
        change: 'removed',
        datePressed: '2024-02-15 00:00:00',
        dates: ['2024-02-20 00:00:00'],
      },
    ],
  ]);
});

test('wheel ends February 2024 on day 29 and preserves the time', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker
      mode="wheel"
      columns={['day']}
      date="2024-02-28 12:34:56"
      onChange={onChange}
    />
  );

  const leapDay = screen.getByText('29');
  expect(screen.queryByText('30')).toBeNull();
  const end = { nativeEvent: { contentOffset: { y: 28 * 44 } } };
  fireEvent(leapDay, 'scrollBeginDrag');
  fireEvent(leapDay, 'scrollEndDrag', end);
  fireEvent(leapDay, 'momentumScrollEnd', end);

  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'wheel', date: '2024-02-29 12:34:56' }],
  ]);
});
