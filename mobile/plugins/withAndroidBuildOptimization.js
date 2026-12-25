const { withAppBuildGradle, withGradleProperties } = require('@expo/config-plugins');

/**
 * Helper to upsert a property in Android gradle.properties.
 */
function setGradleProperty(properties, key, value) {
  const existing = properties.find((item) => item.type === 'property' && item.key === key);
  if (existing) {
    existing.value = value;
  } else {
    properties.push({ type: 'property', key, value });
  }
}

/**
 * Configures Android Gradle memory, concurrency, PNG crunching, and lint settings
 * so CI and cloud release builds complete reliably without OOM or timeout hangs.
 */
function withAndroidBuildOptimization(config) {
  config = withGradleProperties(config, (modConfig) => {
    setGradleProperty(
      modConfig.modResults,
      'org.gradle.jvmargs',
      '-Xmx4096m -XX:MaxMetaspaceSize=1024m'
    );
    setGradleProperty(modConfig.modResults, 'org.gradle.workers.max', '2');
    setGradleProperty(modConfig.modResults, 'android.enablePngCrunchInReleaseBuilds', 'false');

    if (process.env.EXPO_ANDROID_PREVIEW_ARM64_ONLY === '1') {
      setGradleProperty(modConfig.modResults, 'reactNativeArchitectures', 'arm64-v8a');
    }

    return modConfig;
  });

  config = withAppBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== 'groovy') {
      return modConfig;
    }

    const marker = '// [CI] Disable redundant lintVital in release builds';
    if (!modConfig.modResults.contents.includes(marker)) {
      const lintBlock = `
    ${marker}
    lint {
        checkReleaseBuilds false
        abortOnError false
    }`;
      modConfig.modResults.contents = modConfig.modResults.contents.replace(
        /android\s*\{/,
        `android {${lintBlock}`
      );
    }

    return modConfig;
  });

  return config;
}

module.exports = withAndroidBuildOptimization;
