import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Image, ImageSource } from 'expo-image';
import { getMakeupStyleImageUrl } from '@/lib/glamlySupabase';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';

const COLUMN_WIDTH = 132;
const GAP = 10;
const SPEED_PX_PER_SEC = 38; // px per second scroll speed to the left

type Tile = {
  src: ImageSource;
  height: number;
};

type ColumnData = {
  tiles: Tile[];
};

const look = (num: string): ImageSource => ({
  uri: getMakeupStyleImageUrl(`look-${num}.jpg`),
});

// 7 diverse columns looping strictly the 10 free curated looks
const BASE_COLUMNS: ColumnData[] = [
  // Column 1: tall, short-portrait, medium-tall, medium
  {
    tiles: [
      { src: look('203'), height: 240 },
      { src: look('009'), height: 170 },
      { src: look('132'), height: 210 },
      { src: look('037'), height: 185 },
    ],
  },
  // Column 2: short-portrait, tall, short-portrait, medium-tall
  {
    tiles: [
      { src: look('209'), height: 172 },
      { src: look('145'), height: 252 },
      { src: look('196'), height: 180 },
      { src: look('073'), height: 215 },
    ],
  },
  // Column 3: medium-tall, medium, tall, short-portrait
  {
    tiles: [
      { src: look('155'), height: 215 },
      { src: look('184'), height: 182 },
      { src: look('203'), height: 245 },
      { src: look('009'), height: 175 },
    ],
  },
  // Column 4: very tall, short-portrait, medium, medium
  {
    tiles: [
      { src: look('132'), height: 255 },
      { src: look('037'), height: 168 },
      { src: look('209'), height: 200 },
      { src: look('145'), height: 190 },
    ],
  },
  // Column 5: short-portrait, medium-tall, tall, medium
  {
    tiles: [
      { src: look('196'), height: 175 },
      { src: look('073'), height: 220 },
      { src: look('155'), height: 248 },
      { src: look('184'), height: 185 },
    ],
  },
  // Column 6: medium, tall, short-portrait, medium
  {
    tiles: [
      { src: look('203'), height: 205 },
      { src: look('009'), height: 250 },
      { src: look('132'), height: 172 },
      { src: look('037'), height: 195 },
    ],
  },
  // Column 7: short-portrait, medium, tall, short-portrait
  {
    tiles: [
      { src: look('209'), height: 180 },
      { src: look('145'), height: 192 },
      { src: look('196'), height: 252 },
      { src: look('073'), height: 170 },
    ],
  },
];

const SINGLE_SET_WIDTH = BASE_COLUMNS.length * (COLUMN_WIDTH + GAP);
const DURATION = (SINGLE_SET_WIDTH / SPEED_PX_PER_SEC) * 1000;

export default function MasonryMarquee() {
  const translateX = useSharedValue(0);

  useEffect(() => {
    translateX.value = withRepeat(
      withTiming(-SINGLE_SET_WIDTH, {
        duration: DURATION,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
    return () => cancelAnimation(translateX);
  }, [translateX]);

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  // Double repeat (2 x 7 = 14 columns = ~1988px) guarantees seamless looping
  const allColumns = [...BASE_COLUMNS, ...BASE_COLUMNS];

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.marqueeTrack, trackAnimatedStyle]}>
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
                  contentFit="cover"
                  cachePolicy="memory-disk"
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
