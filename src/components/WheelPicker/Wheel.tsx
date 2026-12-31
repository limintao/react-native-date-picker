import { memo } from 'react';
import { Platform } from 'react-native';
import WheelNative from './WheelNative';
import WheelWeb from './WheelWeb';
import { PickerOption } from '../../types';

interface WheelProps {
  value: number;
  circular?: boolean;
  onChange?: (value: number) => void;
  items: Array<PickerOption>;
}

const Wheel: React.FC<WheelProps> = (props) => {
  const Component = Platform.OS === 'web' ? WheelWeb : WheelNative;
  return (
    <Component
      {...props}
      onChange={(value: number | string) => props.onChange?.(Number(value))}
    />
  );
};

export default memo(Wheel);
