import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export function useAnnounce(message) {
  useEffect(() => {
    if (Platform.OS === 'ios' && typeof message === 'string' && message.length > 0) {
      AccessibilityInfo.announceForAccessibility(message);
    }
  }, [message]);
}
