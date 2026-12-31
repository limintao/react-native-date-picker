import { Text, View, Pressable, StyleSheet } from 'react-native';
import { useCalendarContext } from '../CalendarContext';
import { getYearRange } from '../utils';

const YearSelector: React.FC = () => {
  const { visibleMonth, yearPage, selectPage, theme } = useCalendarContext();
  const selectedYear = visibleMonth.year();
  const color = theme.selectedItemColor || '#0047FF';

  return (
    <View style={styles.container}>
      <View style={styles.years}>
        {getYearRange(yearPage).map((year) => {
          const active = year === selectedYear;
          return (
            <Pressable
              key={year}
              onPress={() => selectPage('year', year)}
              style={styles.yearCell}
              accessibilityRole="button"
              accessibilityLabel={year.toString()}
            >
              <View
                style={[
                  styles.year,
                  theme.yearContainerStyle,
                  active && { borderColor: color, backgroundColor: color },
                ]}
              >
                <Text
                  style={
                    active
                      ? { color: '#fff', ...theme.selectedTextStyle }
                      : theme.calendarTextStyle
                  }
                >
                  {year}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    margin: 5,
    width: '100%',
  },
  yearCell: {
    width: '33.3%',
  },
  years: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
  },
  year: {
    paddingVertical: 15,
    margin: 2,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    borderColor: '#E5E5E5',
    backgroundColor: '#FFFFFF',
  },
});

export default YearSelector;
