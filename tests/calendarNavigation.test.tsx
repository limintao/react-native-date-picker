import { useLayoutEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';
import DateTimePicker from '../src';

function button(name: string) {
  return screen.getByRole('button', { name });
}

function press(name: string) {
  fireEvent.press(button(name));
}

function scroll(column: number | string, index: number) {
  // A boundary can remove 00 from a column. Locate the scroll view by position.
  const item =
    typeof column === 'string'
      ? screen.getByText(column)
      : screen.UNSAFE_getAllByType(ScrollView)[column]!;
  const end = { nativeEvent: { contentOffset: { y: index * 44 } } };
  fireEvent(item, 'scrollBeginDrag');
  fireEvent(item, 'scrollEndDrag', end);
  fireEvent(item, 'momentumScrollEnd', end);
}

function single(date?: string | null, minDate?: string) {
  const onChange = jest.fn();
  const picker = (value?: string | null) => (
    <DateTimePicker
      mode="single"
      timePicker
      date={value}
      minDate={minDate}
      onChange={onChange}
    />
  );
  const { rerender } = render(picker(date));
  return {
    onChange,
    update: (value: string | null) => rerender(picker(value)),
  };
}

test.each([false, true])(
  'edits January while browsing February until a day is picked (feedback: %s)',
  (controlled) => {
    const { onChange, update } = single('2024-01-15 12:30:00');
    press('Next');
    expect(button('二月')).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();

    press('12:30:00');
    expect(button('二月')).toBeOnTheScreen();
    scroll(1, 31);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-01-15 12:31:00' }],
    ]);
    if (controlled) update(onChange.mock.lastCall![0].date);
    expect(button('二月')).toBeOnTheScreen();

    press('12:31:00');
    expect(button('二月')).toBeOnTheScreen();
    expect(button('15')).not.toHaveStyle({ backgroundColor: '#0047FF' });
    press('16');
    expect(button('16')).toHaveStyle({ backgroundColor: '#0047FF' });
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-01-15 12:31:00' }],
      [{ mode: 'single', date: '2024-02-16 12:31:00' }],
    ]);
  }
);

test('month navigation keeps the edited time until a day is selected', () => {
  const { onChange } = single('2024-12-15 12:30:00');
  press('Next');
  press('12:30:00');
  scroll(1, 31);
  press('12:31:00');
  press('一月');
  press('三月');
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-12-15 12:31:00' }],
  ]);
  expect(button('三月')).toBeOnTheScreen();
  expect(button('15')).not.toHaveStyle({ backgroundColor: '#0047FF' });
  press('16');
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-12-15 12:31:00' }],
    [{ mode: 'single', date: '2025-03-16 12:31:00' }],
  ]);
});

test('year and month panels only navigate, including when time is disabled', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker mode="single" date="2024-02-29" onChange={onChange} />
  );
  press('2024');
  press('2025');
  expect(button('2025')).toBeOnTheScreen();
  expect(button('28')).not.toHaveStyle({ backgroundColor: '#0047FF' });
  expect(onChange).not.toHaveBeenCalled();
  press('二月');
  press('Next');
  expect(button('2026')).toBeOnTheScreen();
  press('三月');
  expect(onChange).not.toHaveBeenCalled();
  press('15');
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2026-03-15 00:00:00' }],
  ]);
});

test('editing time after choosing a year and a month retains the selected leap day', () => {
  const { onChange } = single('2024-02-29 08:20:45');
  press('2024');
  press('2025');
  press('二月');
  press('三月');
  expect(onChange).not.toHaveBeenCalled();
  press('08:20:45');
  scroll(1, 21);
  expect(button('2025')).toBeOnTheScreen();
  expect(button('三月')).toBeOnTheScreen();
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-02-29 08:21:45' }],
  ]);
});

test('paging in the month panel changes the visible year without submitting', () => {
  const { onChange } = single('2024-01-31 12:30:00');
  press('一月');
  press('Prev');
  expect(button('2023')).toBeOnTheScreen();
  press('二月');
  expect(button('二月')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: '29' })).toBeNull();
  expect(onChange).not.toHaveBeenCalled();
});

test('consecutive arrows in one batch each advance the calendar by one month', () => {
  const { onChange } = single('2024-12-31 08:20:45');
  act(() => {
    press('Next');
    press('Next');
  });
  expect(button('二月')).toBeOnTheScreen();
  expect(button('2025')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: '29' })).toBeNull();
  expect(onChange).not.toHaveBeenCalled();

  act(() => {
    press('Prev');
    press('Prev');
  });
  expect(button('十二月')).toBeOnTheScreen();
  expect(button('31')).toHaveStyle({ backgroundColor: '#0047FF' });
  expect(onChange).not.toHaveBeenCalled();
});

test('consecutive arrows in the month panel step by whole years', () => {
  const { onChange } = single('2024-02-29 08:20:45');
  press('二月');
  act(() => {
    press('Prev');
    press('Prev');
  });
  expect(button('2022')).toBeOnTheScreen();
  press('三月');
  expect(onChange).not.toHaveBeenCalled();
  press('31');
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2022-03-31 08:20:45' }],
  ]);
});

test('year pages accumulate until a year is chosen or the panel is closed', () => {
  const { onChange } = single('2024-02-29 08:20:45');
  press('2024');
  act(() => {
    press('Next');
    press('Next');
  });
  expect(screen.getByText('2040 - 2051')).toBeOnTheScreen();
  press('2041');
  expect(button('二月')).toBeOnTheScreen();
  press('2041');
  press('Prev');
  press('2041');
  expect(button('2041')).toBeOnTheScreen();
  expect(onChange).not.toHaveBeenCalled();
});

test('a parent date change refreshes an open year panel and its target month', () => {
  const { onChange, update } = single('2024-01-31 12:30:00');
  press('2024');
  press('Prev');
  update('2050-06-15 07:08:09');
  expect(screen.getByText('2040 - 2051')).toBeOnTheScreen();
  press('2051');
  expect(button('六月')).toBeOnTheScreen();
  expect(button('07:08:09')).toBeOnTheScreen();
  expect(onChange).not.toHaveBeenCalled();
});

test('turning off time editing returns to the browsed month', () => {
  const onChange = jest.fn();
  const picker = (timePicker: boolean) => (
    <DateTimePicker
      mode="single"
      date="2024-01-31 12:30:00"
      timePicker={timePicker}
      onChange={onChange}
    />
  );
  const { rerender } = render(picker(true));
  press('Next');
  press('12:30:00');
  expect(button('Next')).toBeDisabled();
  rerender(picker(false));
  expect(button('二月')).toBeOnTheScreen();
  expect(button('29')).toBeOnTheScreen();
  expect(button('Next')).toBeEnabled();
  expect(onChange).not.toHaveBeenCalled();
});

describe('mode transitions', () => {
  test('leaving time for an empty range opens a selectable month', () => {
    const onChange = jest.fn();
    const props = { timePicker: true, minDate: '2024-02-29', onChange };
    const { rerender } = render(
      <DateTimePicker mode="single" date="2024-02-29 12:30:00" {...props} />
    );
    press('Prev');
    press('12:30:00');
    rerender(<DateTimePicker mode="range" {...props} />);

    expect(button('Next')).toBeEnabled();
    expect(button('29')).toBeEnabled();
    press('29');
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate: '2024-02-29 00:00:00', endDate: undefined }],
    ]);
  });

  test('returning from wheel after a clear uses the new calendar bounds', () => {
    const onChange = jest.fn();
    const props = { timePicker: true, initialView: 'time' as const, onChange };
    const { rerender } = render(
      <DateTimePicker mode="single" date="2024-03-15" {...props} />
    );
    rerender(
      <DateTimePicker
        mode="wheel"
        columns={['day']}
        date="2024-03-15"
        {...props}
      />
    );
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    rerender(
      <DateTimePicker
        mode="single"
        date={null}
        maxDate="2024-02-29"
        {...props}
      />
    );
    expect(button('Next')).toBeEnabled();
    expect(button('29')).toBeEnabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  test.each(['time', 'day'] as const)(
    'the first layout after leaving single %s shows the new selection',
    (initialView) => {
      let hasLeapDay = false;
      function Parent({ mode }: { mode: 'single' | 'multiple' }) {
        useLayoutEffect(() => {
          // A parent may need to focus the new selection as soon as it mounts.
          if (mode === 'multiple') {
            hasLeapDay =
              screen.queryByRole('button', { name: '二月' }) !== null;
            if (hasLeapDay)
              expect(button('29')).toHaveStyle({ backgroundColor: '#0047FF' });
          }
        }, [mode]);
        return (
          <DateTimePicker
            mode={mode}
            date="2024-01-15 12:30:00"
            dates={['2024-02-29']}
            timePicker
            initialView={initialView}
          />
        );
      }
      const { rerender } = render(<Parent mode="single" />);
      if (initialView === 'time') expect(button('Next')).toBeDisabled();
      rerender(<Parent mode="multiple" />);
      expect(hasLeapDay).toBe(true);
      expect(button('29')).toBeEnabled();
    }
  );

  test.each(['single', 'range', 'multiple'] as const)(
    '%s ignores an unavailable initial time view and keeps a valid panel on rerender',
    (mode) => {
      const onChange = jest.fn();
      const picker = (height: number) => (
        <DateTimePicker
          mode={mode}
          timePicker={mode !== 'single'}
          initialView="time"
          minDate="2024-01-01"
          maxDate="2024-01-31"
          height={height}
          onChange={onChange}
        />
      );
      const { rerender } = render(picker(300));
      expect(button('15')).toBeEnabled();
      expect(screen.queryByRole('button', { name: /:/ })).toBeNull();
      press('一月');
      rerender(picker(320));
      expect(button('二月')).toBeOnTheScreen();
      press('Next');
      expect(button('2025')).toBeOnTheScreen();
      expect(onChange).not.toHaveBeenCalled();
    }
  );

  test('clearing the date and disabling time does not reopen the wheels when re-enabled', () => {
    const onChange = jest.fn();
    const props = { initialView: 'time' as const, onChange };
    const { rerender } = render(
      <DateTimePicker mode="single" timePicker date="2024-01-15" {...props} />
    );
    expect(button('Next')).toBeDisabled();
    rerender(<DateTimePicker mode="single" date={null} {...props} />);
    expect(button('15')).not.toHaveStyle({ backgroundColor: '#0047FF' });
    expect(screen.queryByRole('button', { name: /:/ })).toBeNull();
    rerender(
      <DateTimePicker mode="single" timePicker date={null} {...props} />
    );
    expect(button('15')).toBeEnabled();
    expect(button('Next')).toBeEnabled();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('one instance accepts one edit per action across all four modes', () => {
    const onChange = jest.fn();
    const props = { date: '2024-01-15 12:30:00', timePicker: true, onChange };
    const { rerender } = render(<DateTimePicker mode="single" {...props} />);
    press('12:30:00');
    rerender(<DateTimePicker mode="range" {...props} />);
    press('15');
    rerender(<DateTimePicker mode="multiple" {...props} />);
    press('18');
    rerender(<DateTimePicker mode="wheel" columns={['day']} {...props} />);
    scroll(0, 15);
    rerender(<DateTimePicker mode="single" {...props} />);
    press('17');
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'range', startDate: '2024-01-15 00:00:00', endDate: undefined }],
      [
        {
          mode: 'multiple',
          change: 'added',
          datePressed: '2024-01-18 00:00:00',
          dates: ['2024-01-18 00:00:00'],
        },
      ],
      [{ mode: 'wheel', date: '2024-01-16 12:30:00' }],
      [{ mode: 'single', date: '2024-01-17 12:30:00' }],
    ]);
  });
});

test('switching from wheel to calendar shows the most recent wheel selection', () => {
  const onChange = jest.fn();
  const { rerender } = render(
    <DateTimePicker
      mode="wheel"
      date="2024-01-31 12:30:00"
      columns={['month']}
      onChange={onChange}
    />
  );
  scroll('02', 1);
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'wheel', date: '2024-02-29 12:30:00' }],
  ]);
  rerender(
    <DateTimePicker
      mode="single"
      date={onChange.mock.lastCall![0].date}
      timePicker
      onChange={onChange}
    />
  );
  expect(button('二月')).toBeOnTheScreen();
  expect(button('29')).toHaveStyle({ backgroundColor: '#0047FF' });
  expect(onChange).toHaveBeenCalledTimes(1);
});

test('picking a visible day in the adjacent month follows it and keeps the time', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker
      mode="single"
      date="2024-02-29 08:20:45"
      timePicker
      displayFullDays
      onChange={onChange}
    />
  );
  const [, marchFirst] = screen.getAllByRole('button', { name: '1' });
  fireEvent.press(marchFirst!);
  expect(button('三月')).toBeOnTheScreen();
  expect(screen.getAllByRole('button', { name: '1' })[0]).toHaveStyle({
    backgroundColor: '#0047FF',
  });
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-03-01 08:20:45' }],
  ]);
});

test.each(['range', 'multiple'] as const)(
  '%s feedback keeps the visible end month while the first day stays earlier',
  (mode) => {
    const onChange = jest.fn();
    const picker = (end?: string) =>
      mode === 'range' ? (
        <DateTimePicker
          mode="range"
          startDate="2024-01-31"
          endDate={end}
          onChange={onChange}
        />
      ) : (
        <DateTimePicker
          mode="multiple"
          dates={end ? ['2024-01-31', end] : ['2024-01-31']}
          onChange={onChange}
        />
      );
    const { rerender } = render(picker());
    press('Next');
    expect(onChange).not.toHaveBeenCalled();
    press('15');
    const change = onChange.mock.lastCall![0];
    rerender(picker(mode === 'range' ? change.endDate : change.datePressed));
    expect(button('二月')).toBeOnTheScreen();
    expect(button('15')).toHaveStyle({ backgroundColor: '#0047FF' });
    expect(onChange).toHaveBeenCalledTimes(1);
  }
);

test.each([
  ['2024-01-31', 'Next', '二月', '2024'],
  ['2024-12-31', 'Next', '一月', '2025'],
  ['2024-02-29', 'Prev', '一月', '2024'],
])(
  'paging from %s cannot change the day being edited',
  (date, arrow, month, year) => {
    const { onChange } = single(`${date} 08:20:45`);
    press(arrow);
    expect(button(month)).toBeOnTheScreen();
    expect(button(year)).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();

    press('08:20:45');
    act(() => {
      scroll(0, 9);
      scroll(2, 46);
    });
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: `${date} 09:20:45` }],
      [{ mode: 'single', date: `${date} 09:20:46` }],
    ]);
    expect(button('09:20:46')).toBeOnTheScreen();
  }
);

test('a new date from the parent moves the calendar and replaces the time base', () => {
  const { onChange, update } = single('2024-01-31 12:30:00');
  press('Next');
  update('2025-03-16 07:08:09');
  expect(button('三月')).toBeOnTheScreen();
  expect(button('16')).toHaveStyle({ backgroundColor: '#0047FF' });
  press('Prev');
  expect(onChange).not.toHaveBeenCalled();
  press('07:08:09');
  scroll(1, 10);
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2025-03-16 07:10:09' }],
  ]);
});

test('an open time panel follows parent edits without losing the browsed month on a same-day update', () => {
  const { onChange, update } = single('2024-01-31 12:30:00');
  press('Next');
  press('12:30:00');
  update('2024-01-31 07:08:09');
  expect(button('二月')).toBeOnTheScreen();
  expect(button('07:08:09')).toBeOnTheScreen();
  scroll(1, 10);
  update('2025-03-16 21:22:23');
  expect(button('三月')).toBeOnTheScreen();
  expect(button('2025')).toBeOnTheScreen();
  scroll(2, 24);
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-01-31 07:10:09' }],
    [{ mode: 'single', date: '2025-03-16 21:22:24' }],
  ]);
});

test('equivalent Date props do not undo a local time edit when the parent rerenders', () => {
  const onChange = jest.fn();
  const picker = () => (
    <DateTimePicker
      mode="single"
      timePicker
      date={new Date(2024, 0, 31, 12, 30)}
      onChange={onChange}
    />
  );
  const { rerender } = render(picker());
  press('Next');
  press('12:30:00');
  scroll(1, 31);
  rerender(picker());
  expect(button('二月')).toBeOnTheScreen();
  scroll(2, 45);
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'single', date: '2024-01-31 12:31:00' }],
    [{ mode: 'single', date: '2024-01-31 12:31:45' }],
  ]);
});

describe('no selected day', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2024, 0, 31, 12, 30) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('uses the initial local time even after paging and midnight', () => {
    const { onChange } = single();
    expect(button('31')).not.toHaveStyle({ backgroundColor: '#0047FF' });
    jest.setSystemTime(new Date(2024, 1, 1, 0, 5));
    press('Next');
    expect(onChange).not.toHaveBeenCalled();
    press('12:30:00');
    scroll(1, 31);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-01-31 12:31:00' }],
    ]);
  });

  test('recreating a boundary after midnight keeps the original time until a day is picked', () => {
    const onChange = jest.fn();
    const picker = () => (
      <DateTimePicker
        mode="single"
        timePicker
        minDate={new Date(2024, 0, 1)}
        onChange={onChange}
      />
    );
    const { rerender } = render(picker());
    press('Next');
    jest.setSystemTime(new Date(2024, 1, 1, 0, 5));
    rerender(picker());
    expect(button('二月')).toBeOnTheScreen();
    press('12:30:00');
    scroll(1, 31);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-01-31 12:31:00' }],
    ]);
  });

  test('an updated boundary preserves a local selection and its time while browsing', () => {
    const onChange = jest.fn();
    const picker = (maxDate: string) => (
      <DateTimePicker
        mode="single"
        timePicker
        maxDate={maxDate}
        onChange={onChange}
      />
    );
    const { rerender } = render(picker('2024-02-29'));
    press('15');
    press('Next');
    press('12:30:00');
    scroll(1, 31);
    rerender(picker('2024-03-31'));
    expect(button('二月')).toBeOnTheScreen();
    scroll(2, 45);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-01-15 12:30:00' }],
      [{ mode: 'single', date: '2024-01-15 12:31:00' }],
      [{ mode: 'single', date: '2024-01-15 12:31:45' }],
    ]);
  });

  test('clearing the selection uses now clamped to the allowed range', () => {
    const { onChange, update } = single(
      '2024-05-19 20:19:18',
      '2024-02-29 08:15:00'
    );
    update(null);
    press('Next');
    expect(onChange).not.toHaveBeenCalled();
    press('08:15:00');
    scroll(1, 1); // The first available minute is 15.
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-02-29 08:16:00' }],
    ]);
  });

  test('an explicit clear after a local edit resets the time and keeps the page', () => {
    const { onChange, update } = single();
    press('15');
    press('Next');
    jest.setSystemTime(new Date(2024, 2, 1, 7, 8, 9));
    update(null);
    expect(button('二月')).toBeOnTheScreen();
    press('07:08:09');
    scroll(1, 10);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode: 'single', date: '2024-01-15 12:30:00' }],
      [{ mode: 'single', date: '2024-03-01 07:10:09' }],
    ]);
  });
});

test('wheel mode retains the latest value across columns in the same batch', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker
      mode="wheel"
      date="2024-02-29 12:30:00"
      columns={['hour', 'minute']}
      onChange={onChange}
    />
  );
  act(() => {
    scroll(0, 13);
    scroll(1, 31);
  });
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'wheel', date: '2024-02-29 13:30:00' }],
    [{ mode: 'wheel', date: '2024-02-29 13:31:00' }],
  ]);
});

test('wheel year and month changes still commit immediately', () => {
  const onChange = jest.fn();
  render(
    <DateTimePicker
      mode="wheel"
      columns={['year', 'month']}
      minDate="2024-01-01"
      maxDate="2025-12-31"
      date="2024-01-31 12:30:00"
      onChange={onChange}
    />
  );
  act(() => {
    scroll('02', 1);
    scroll('2025', 1);
  });
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'wheel', date: '2024-02-29 12:30:00' }],
    [{ mode: 'wheel', date: '2025-02-28 12:30:00' }],
  ]);
});
