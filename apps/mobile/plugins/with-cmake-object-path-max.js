const { withGradleProperties } = require('expo/config-plugins');

/**
 * Windows long-path fix (survives `expo prebuild`).
 *
 * Expo SDK 58's `expo-root-project` plugin injects `-DCMAKE_OBJECT_PATH_MAX=1024` into every
 * CMake module. CMake's real Windows default is 250 and it HASHES object-file paths longer
 * than that. Raising the limit to 1024 disables that hashing, so deeply nested paths (React
 * Native codegen under node_modules, e.g. rngesturehandler_codegen) reach Ninja unchanged.
 * The Ninja bundled with the only installed CMake (3.22.1) still enforces the 260-char
 * MAX_PATH limit and fails the build with "Filename longer than 260 characters".
 *
 * Setting `expo.android.cmakeObjectPathMax=0` opts out of the 1024 override and restores
 * CMake's platform default, so long object paths get hashed back under the limit. Nothing is
 * downgraded; only CMake's built-in Windows hashing is re-enabled.
 */
const PROPERTY_NAME = 'expo.android.cmakeObjectPathMax';
const PROPERTY_VALUE = '0';

module.exports = function withCmakeObjectPathMax(config) {
  return withGradleProperties(config, (config) => {
    const properties = config.modResults;
    const existing = properties.find(
      (item) => item.type === 'property' && item.key === PROPERTY_NAME
    );

    if (existing) {
      existing.value = PROPERTY_VALUE;
    } else {
      properties.push({
        type: 'property',
        key: PROPERTY_NAME,
        value: PROPERTY_VALUE,
      });
    }

    return config;
  });
};
