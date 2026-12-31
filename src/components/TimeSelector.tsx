import { Text, View, StyleSheet } from 'react-native';
import { useCalendarContext } from '../CalendarContext';
import { CONTAINER_HEIGHT } from '../enums';
import WheelSelector from './WheelSelector';

const TimeSelector: React.FC = () => {
  const { theme } = useCalendarContext();
  const separator = [styles.timePickerText, theme.wheelPickerTextStyle];

  return (
    <View style={styles.container}>
      <View style={styles.timePickerContainer}>
        <WheelSelector type="hour" />
        <Text style={separator}>:</Text>
        <WheelSelector type="minute" />
        <Text style={separator}>:</Text>
        <WheelSelector type="second" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: CONTAINER_HEIGHT / 2,
    height: CONTAINER_HEIGHT / 2,
  },
  timePickerText: {
    fontSize: 24,
    fontWeight: 'bold',
    marginHorizontal: 5,
  },
});

export default TimeSelector;
