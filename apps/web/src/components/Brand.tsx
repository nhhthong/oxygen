'use client';

import {SparklesIcon} from '@heroicons/react/24/outline';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';

export function Brand() {
  return (
    <VStack gap={2} hAlign="center">
      <Icon icon={SparklesIcon} size="lg" />
      <Text type="body" weight="bold" size="lg">
        Oxygen
      </Text>
    </VStack>
  );
}
