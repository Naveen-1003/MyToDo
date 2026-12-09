/**
 * Windows fix: the default CMake 3.22 ships a ninja that cannot handle paths over 260 characters,
 * which native libraries (Skia, Rive, gesture-handler codegen) exceed. CMake 3.31.6's ninja can,
 * as long as Windows long paths are enabled. Harmless on other platforms if that version is installed
 * (install it via SDK Manager > SDK Tools > CMake).
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const CMAKE_VERSION = '3.31.6';

module.exports = function withWindowsCmake(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') return cfg;
    if (cfg.modResults.contents.includes(`version "${CMAKE_VERSION}"`)) return cfg;
    cfg.modResults.contents = cfg.modResults.contents.replace(
      /^android \{\n/m,
      `android {\n    externalNativeBuild {\n        cmake {\n            version "${CMAKE_VERSION}"\n        }\n    }\n`,
    );
    return cfg;
  });
};
