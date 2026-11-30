import { Host, Picker, Row } from '@expo/ui';
import { useState } from 'react';
import { Modal, Pressable, Text, TouchableOpacity } from 'react-native';

import type { PlanTime } from '@/types/plan';

const hours = Array.from({ length: 12 }, (_, index) => index + 1);
const minutes = [0, 15, 30, 45];
const periods = ['AM', 'PM'] as const;
type Period = (typeof periods)[number];

// Where the wheels start: the confirmed time, or 7:00 PM if none has been set.
function wheelsFor(value: PlanTime | null): { hour: number; minute: number; period: Period } {
  if (!value) return { hour: 7, minute: 0, period: 'PM' };
  return { hour: value.hour % 12 || 12, minute: value.minute, period: value.hour < 12 ? 'AM' : 'PM' };
}

type Props = { visible: boolean; value: PlanTime | null; onConfirm: (time: PlanTime) => void; onClose: () => void };

// Alarm-style wheels: hour, minute (15-minute steps), AM/PM.
export function TimePickerModal({ visible, value, onConfirm, onClose }: Props) {
  const [wheels, setWheels] = useState(() => wheelsFor(value));
  const [wasVisible, setWasVisible] = useState(visible);
  const { hour, minute, period } = wheels;

  // The modal stays mounted while closed, so each opening starts again from the confirmed time.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setWheels(wheelsFor(value));
  }

  const setHour = (next: number) => setWheels(current => ({ ...current, hour: next }));
  const setMinute = (next: number) => setWheels(current => ({ ...current, minute: next }));
  const setPeriod = (next: Period) => setWheels(current => ({ ...current, period: next }));

  function handleConfirm() {
    onConfirm({ hour: (hour % 12) + (period === 'PM' ? 12 : 0), minute });
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close time picker" onPress={onClose} className="flex-1 items-center justify-center bg-charcoal/40 px-5">
        <Pressable className="w-full rounded-3xl bg-background p-5">
          <Text accessibilityRole="header" className="mb-2 text-center font-poppins-semibold text-[17px] text-charcoal">What time?</Text>
          <Host colorScheme="light" style={{ height: 180 }}>
            <Row>
              <Picker appearance="wheel" accessibilityLabel="Hour" selectedValue={hour} onValueChange={setHour}>
                {hours.map(item => <Picker.Item key={item} label={String(item)} value={item} />)}
              </Picker>
              <Picker appearance="wheel" accessibilityLabel="Minute" selectedValue={minute} onValueChange={setMinute}>
                {minutes.map(item => <Picker.Item key={item} label={String(item).padStart(2, '0')} value={item} />)}
              </Picker>
              <Picker appearance="wheel" accessibilityLabel="AM or PM" selectedValue={period} onValueChange={next => setPeriod(next as Period)}>
                {periods.map(item => <Picker.Item key={item} label={item} value={item} />)}
              </Picker>
            </Row>
          </Host>
          <TouchableOpacity accessibilityRole="button" activeOpacity={0.8} onPress={handleConfirm} className="auth-submit mt-3">
            <Text className="auth-submit__label">Set time</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
