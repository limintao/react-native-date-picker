import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import { Animated, Platform, ScrollView } from 'react-native';
import DateTimePicker from '../src';

const at = (time: string) => `2024-01-15 ${time}`;

function picker(
  mode: 'single' | 'wheel',
  date: string,
  min?: string,
  max?: string
) {
  const onChange = jest.fn();
  const element = (lower?: string, upper?: string) => {
    const props = {
      date: at(date),
      minDate: lower && at(lower),
      maxDate: upper && at(upper),
      onChange,
    };
    return mode === 'single' ? (
      <DateTimePicker mode="single" timePicker initialView="time" {...props} />
    ) : (
      <DateTimePicker
        mode="wheel"
        columns={['hour', 'minute', 'second']}
        {...props}
      />
    );
  };
  const { rerender, unmount } = render(element(min, max));
  return {
    onChange,
    unmount,
    bounds: (lower: string, upper: string) => rerender(element(lower, upper)),
  };
}

function column(index: number) {
  return screen.UNSAFE_getAllByType(ScrollView)[index]!;
}

function drag(index: number, row: number, settle = true) {
  const wheel = column(index);
  const end = { nativeEvent: { contentOffset: { y: row * 44 } } };
  fireEvent(wheel, 'scrollBeginDrag');
  fireEvent(wheel, 'scrollEndDrag', end);
  if (settle) fireEvent(wheel, 'momentumScrollEnd', end);
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('native rows apply changed styles and clear removed overrides during a fling', () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const onChange = jest.fn();
  const element = (color?: string) => (
    <DateTimePicker
      mode="wheel"
      columns={['second']}
      date={at('11:30:20')}
      wheelPickerItemStyle={color ? { backgroundColor: color } : undefined}
      wheelPickerTextStyle={color ? { color } : undefined}
      onChange={onChange}
    />
  );
  const { rerender } = render(element('red'));
  const item = () => within(column(0)).getByText('20');
  const row = () => {
    let parent = item().parent;
    while (parent && typeof parent.type !== 'string') parent = parent.parent;
    return parent;
  };
  expect(item()).toHaveStyle({ color: 'red' });
  expect(row()).toHaveStyle({ backgroundColor: 'red' });
  drag(0, 22, false);
  rerender(element('blue'));
  expect(item()).toHaveStyle({ color: 'blue' });
  expect(row()).toHaveStyle({ backgroundColor: 'blue' });
  rerender(element());
  expect(item()).not.toHaveStyle({ color: 'blue' });
  expect(row()).not.toHaveStyle({ backgroundColor: 'blue' });
  fireEvent(column(0), 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { y: 25 * 44 } },
  });
  expect(onChange.mock.calls).toStrictEqual([
    [{ mode: 'wheel', date: at('11:30:25') }],
  ]);
});

describe.each(['single', 'wheel'] as const)('%s time bounds', (mode) => {
  test('stops at 12:30:00 without notifying, then permits 11:59', () => {
    const { onChange } = picker(mode, '12:30:00', undefined, '12:30:00');
    drag(0, 13);
    expect(onChange).not.toHaveBeenCalled();
    expect(within(column(0)).queryByText('13')).toBeNull();
    expect(within(column(1)).queryByText('31')).toBeNull();
    expect(column(2).props.scrollEnabled).toBe(false);
    if (mode === 'single')
      expect(screen.getByText('12:30:00')).toBeOnTheScreen();

    drag(0, 11);
    expect(within(column(1)).getByText('59')).toBeOnTheScreen();
    drag(1, 59);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:30:00') }],
      [{ mode, date: at('11:59:00') }],
    ]);
  });

  test('limits seconds inclusively and resets pending edits when bounds shrink', () => {
    const { onChange, bounds } = picker(
      mode,
      '12:30:18',
      '12:30:15',
      '12:30:20'
    );
    expect(column(0).props.scrollEnabled).toBe(false);
    expect(column(1).props.scrollEnabled).toBe(false);
    const seconds = within(column(2));
    expect(seconds.queryByText('14')).toBeNull();
    expect(seconds.queryByText('21')).toBeNull();
    drag(2, 0);
    drag(2, 5);
    drag(2, 1, false);
    bounds('12:30:17', '12:30:17');
    act(() => jest.advanceTimersByTime(500));
    expect(column(2).props.scrollEnabled).toBe(false);
    expect(within(column(2)).getByText('17')).toBeOnTheScreen();
    if (mode === 'single')
      expect(screen.getByText('12:30:17')).toBeOnTheScreen();
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('12:30:15') }],
      [{ mode, date: at('12:30:20') }],
    ]);
  });

  test('constrains lower columns when moving to the first allowed hour', () => {
    const { onChange } = picker(mode, '11:05:03', '10:15:20', '12:30:00');
    drag(0, 0);
    expect(within(column(1)).queryByText('14')).toBeNull();
    expect(within(column(2)).queryByText('19')).toBeNull();
    drag(1, 1);
    drag(2, 0);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('10:15:20') }],
      [{ mode, date: at('10:16:20') }],
      [{ mode, date: at('10:16:00') }],
    ]);
  });

  test('three releases in one batch notify only once for the same clamped time', () => {
    const { onChange } = picker(mode, '11:59:59', undefined, '12:30:00');
    act(() => {
      drag(0, 12);
      drag(1, 58);
      drag(2, 58);
    });
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('12:30:00') }],
    ]);
  });

  test('relaxing the upper bound keeps a valid local edit', () => {
    const { onChange, bounds } = picker(
      mode,
      '12:30:00',
      '00:00:00',
      '12:30:00'
    );
    drag(0, 11);
    bounds('00:00:00', '12:15:00');
    bounds('00:00:00', '12:45:00');
    drag(1, 59);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:30:00') }],
      [{ mode, date: at('11:59:00') }],
    ]);
  });

  test('a new drag supersedes a pending release and unmount cancels the last one', () => {
    const { onChange, unmount } = picker(mode, '11:30:00');
    drag(1, 32, false);
    drag(1, 31, false);
    act(() => jest.advanceTimersByTime(500));
    drag(1, 30, false);
    unmount();
    act(() => jest.advanceTimersByTime(500));
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:31:00') }],
    ]);
  });

  test('Android keeps the native stop when fling events arrive late', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { onChange } = picker(mode, '16:35:25');
    const seconds = column(2);
    const atPixel = (px: number) => ({
      nativeEvent: { contentOffset: { y: px / 3.5 }, velocity: { y: -1 } },
    });
    fireEvent(seconds, 'scrollBeginDrag');
    fireEvent(seconds, 'scrollEndDrag', atPixel(3514));
    fireEvent(seconds, 'momentumScrollBegin', atPixel(3514));
    drag(0, 11);
    act(() => jest.advanceTimersByTime(500));
    drag(1, 30);
    fireEvent.scroll(seconds, atPixel(3220));
    act(() => jest.advanceTimersByTime(200));
    fireEvent(seconds, 'momentumScrollEnd', atPixel(3080));
    act(() => jest.advanceTimersByTime(500));
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:35:25') }],
      [{ mode, date: at('11:30:25') }],
      [{ mode, date: at('11:30:20') }],
    ]);
    if (mode === 'single')
      expect(screen.getByText('11:30:20')).toBeOnTheScreen();
  });

  test('Android waits for snap even at zero velocity and ignores repeated ends', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { onChange } = picker(mode, '11:30:20');
    const seconds = column(2);
    const stop = { nativeEvent: { contentOffset: { y: 22 * 44 } } };
    fireEvent(seconds, 'scrollBeginDrag');
    fireEvent(seconds, 'scrollEndDrag', {
      nativeEvent: { contentOffset: { y: 21.6 * 44 }, velocity: { y: 0 } },
    });
    act(() => jest.advanceTimersByTime(700));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent(seconds, 'momentumScrollEnd', stop);
    fireEvent(seconds, 'momentumScrollEnd', stop);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:30:22') }],
    ]);
  });

  test('Android can confirm a snapped row when the end event is missing', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { onChange } = picker(mode, '11:30:20');
    jest
      .spyOn(Animated.Value.prototype, 'stopAnimation')
      .mockImplementation((reply) => reply?.(25 * 44));
    const stop = { nativeEvent: { contentOffset: { y: 25 * 44 } } };
    drag(2, 22, false);
    fireEvent.scroll(column(2), stop);
    act(() => jest.advanceTimersByTime(500));
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:30:25') }],
    ]);
    fireEvent(column(2), 'momentumScrollEnd', stop);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('Android rejects stale native reads and intermediate aligned rows', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { onChange, unmount } = picker(mode, '11:30:20');
    const reads: ((y: number) => void)[] = [];
    jest
      .spyOn(Animated.Value.prototype, 'stopAnimation')
      .mockImplementation((reply) => {
        if (reply) reads.push(reply);
      });
    const atRow = (row: number) => ({
      nativeEvent: { contentOffset: { y: row * 44 } },
    });
    drag(2, 21, false);
    fireEvent.scroll(column(2), atRow(22));
    act(() => jest.advanceTimersByTime(500));
    expect(reads).toHaveLength(1);
    act(() => reads[0]!(24 * 44));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.scroll(column(2), atRow(24));
    act(() => jest.advanceTimersByTime(500));
    fireEvent.scroll(column(2), atRow(25));
    act(() => reads[1]!(24 * 44));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent(column(2), 'momentumScrollEnd', atRow(26));
    drag(2, 27, false);
    fireEvent.scroll(column(2), atRow(28));
    act(() => jest.advanceTimersByTime(500));
    unmount();
    act(() => reads[2]!(28 * 44));
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:30:26') }],
    ]);
  });

  test('Android discards an interrupted fling and a stop from old bounds', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const { onChange, bounds } = picker(mode, '11:30:20');
    const seconds = column(2);
    const stale = { nativeEvent: { contentOffset: { y: 25 * 44 } } };
    drag(2, 23, false);
    fireEvent(seconds, 'momentumScrollBegin', stale);
    fireEvent(seconds, 'scrollBeginDrag');
    fireEvent(seconds, 'momentumScrollEnd', stale);
    const stop = { nativeEvent: { contentOffset: { y: 18 * 44 } } };
    fireEvent(seconds, 'scrollEndDrag', stop);
    fireEvent(seconds, 'momentumScrollEnd', stop);
    drag(2, 23, false);
    bounds('11:30:15', '11:30:22');
    fireEvent(seconds, 'momentumScrollEnd', stale);
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('11:30:18') }],
    ]);
  });

  test('Web stops at both ends of a restricted column instead of wrapping', () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { onChange, unmount } = picker(
      mode,
      '12:30:00',
      '06:00:00',
      '12:30:00'
    );
    // PanResponder's native touch checks do not handle browser wheel events.
    const wheel = (rows: number) => {
      const [hours] = screen.root.findAll((node) => !!node.props.onWheel);
      act(() =>
        hours!.props.onWheel({ deltaY: rows * 36, preventDefault: jest.fn() })
      );
    };
    wheel(1);
    act(() => jest.advanceTimersByTime(500));
    expect(onChange).not.toHaveBeenCalled();
    wheel(-7);
    act(() => jest.advanceTimersByTime(500));
    expect(onChange.mock.calls).toStrictEqual([
      [{ mode, date: at('06:30:00') }],
    ]);
    wheel(1);
    unmount();
    act(() => jest.advanceTimersByTime(500));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
