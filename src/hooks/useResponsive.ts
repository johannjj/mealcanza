import { startTransition, useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { getResponsiveFlags, layout } from '@/theme/layout';

export function useResponsive() {
  const dimensions = useWindowDimensions();
  const [canMeasure, setCanMeasure] = useState(Platform.OS !== 'web');
  useEffect(() => {
    if (Platform.OS === 'web') {
      startTransition(() => setCanMeasure(true));
    }
  }, []);

  // Keep the exported layout and first browser render identical before measuring.
  const { width, height } = canMeasure ? dimensions : { width: 0, height: 0 };
  const flags = getResponsiveFlags(width);

  return {
    width,
    height,
    ...flags,
    maxContentWidth: layout.maxContentWidth,
    formMaxWidth: layout.formMaxWidth,
    minColumnWidth: layout.minColumnWidth,
    minTouchTarget: layout.minTouchTarget,
  };
}
