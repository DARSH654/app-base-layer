import React, { useEffect, useRef } from 'react';
import { View, Image, StyleSheet, Animated, Easing, ImageSourcePropType } from 'react-native';

const COLUMN_WIDTH = 132;
const GAP = 10;
const SPEED_PX_PER_SEC = 38; // px per second scroll speed to the left

type Tile = {
  src: ImageSourcePropType;
  height: number;
};

type ColumnData = {
  tiles: Tile[];
};

// 7 diverse columns with interlocking random heights
// Each column stacks cards vertically so there are no horizontal rows.
// Small cards are directly followed by other cards to tightly fill gaps.
const BASE_COLUMNS: ColumnData[] = [
  // Column 1: starts tall, then small, then medium
  {
    tiles: [
      { src: require('../../assets/images/avatar1.webp'), height: 215 },
      { src: require('../../assets/images/onboarding3.png'), height: 125 },
      { src: require('../../assets/images/avatar2.webp'), height: 170 },
      { src: require('../../assets/images/onboarding1.webp'), height: 150 },
    ],
  },
  // Column 2: starts small, then tall, then small, then medium
  {
    tiles: [
      { src: require('../../assets/images/onboarding3.png'), height: 120 },
      { src: require('../../assets/images/avatar3.webp'), height: 230 },
      { src: require('../../assets/images/avatar1.webp'), height: 135 },
      { src: require('../../assets/images/avatar2.webp'), height: 175 },
    ],
  },
  // Column 3: starts medium, then medium, then tall
  {
    tiles: [
      { src: require('../../assets/images/avatar2.webp'), height: 175 },
      { src: require('../../assets/images/onboarding1.webp'), height: 140 },
      { src: require('../../assets/images/onboarding3.png'), height: 210 },
      { src: require('../../assets/images/avatar1.webp'), height: 135 },
    ],
  },
  // Column 4: starts very tall, then small, then small
  {
    tiles: [
      { src: require('../../assets/images/avatar3.webp'), height: 240 },
      { src: require('../../assets/images/avatar1.webp'), height: 120 },
      { src: require('../../assets/images/avatar2.webp'), height: 155 },
      { src: require('../../assets/images/onboarding3.png'), height: 145 },
    ],
  },
  // Column 5: starts small, then medium, then tall
  {
    tiles: [
      { src: require('../../assets/images/onboarding1.webp'), height: 130 },
      { src: require('../../assets/images/avatar2.webp'), height: 175 },
      { src: require('../../assets/images/avatar1.webp'), height: 210 },
      { src: require('../../assets/images/avatar3.webp'), height: 145 },
    ],
  },
  // Column 6: starts medium, then tall, then small
  {
    tiles: [
      { src: require('../../assets/images/avatar1.webp'), height: 165 },
      { src: require('../../assets/images/onboarding3.png'), height: 220 },
      { src: require('../../assets/images/onboarding1.webp'), height: 130 },
      { src: require('../../assets/images/avatar2.webp'), height: 145 },
    ],
  },
  // Column 7: starts small, then small, then tall
  {
    tiles: [
      { src: require('../../assets/images/avatar2.webp'), height: 135 },
      { src: require('../../assets/images/avatar3.webp'), height: 140 },
      { src: require('../../assets/images/avatar1.webp'), height: 235 },
      { src: require('../../assets/images/onboarding3.png'), height: 150 },
    ],
  },
];

const SINGLE_SET_WIDTH = BASE_COLUMNS.length * (COLUMN_WIDTH + GAP);
const DURATION = (SINGLE_SET_WIDTH / SPEED_PX_PER_SEC) * 1000;

export default function MasonryMarquee({ isActive = true }: { isActive?: boolean }) {
  const translateX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isActive) {
      return;
    }
    translateX.setValue(0);
    const animation = Animated.loop(
      Animated.timing(translateX, {
        toValue: -SINGLE_SET_WIDTH,
        duration: DURATION,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [translateX, isActive]);

  // Double repeat (2 x 7 = 14 columns = ~1988px) guarantees seamless looping with 33% fewer views
  const allColumns = [...BASE_COLUMNS, ...BASE_COLUMNS];

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.marqueeTrack,
          {
            transform: [{ translateX }],
          },
        ]}
      >
        {allColumns.map((col, colIdx) => (
          <View key={colIdx} style={styles.column}>
            {col.tiles.map((tile, tileIdx) => (
              <View
                key={tileIdx}
                style={[
                  styles.card,
                  {
                    height: tile.height,
                    marginBottom: GAP,
                  },
                ]}
              >
                <Image
                  source={tile.src}
                  style={styles.cardImage}
                  resizeMode="cover"
                />
              </View>
            ))}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  marqueeTrack: {
    flexDirection: 'row',
    paddingTop: 16,
  },
  column: {
    width: COLUMN_WIDTH,
    marginRight: GAP,
  },
  card: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#e5e5ea',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
});
