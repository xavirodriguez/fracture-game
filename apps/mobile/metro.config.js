const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Allow importing pure shared simulation code from ../../src/fracture
config.watchFolders = [path.resolve(monorepoRoot, 'src/fracture')];

// Force resolution through apps/mobile/node_modules first so React / RN / TS
// stay pinned to the Expo SDK versions and never leak Vite/web packages.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = true;

// Stub optional peer dependency `msgpackr` (only used by MultiplayerSystems in @arcadekernel/core)
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  msgpackr: path.resolve(projectRoot, 'src/shims/msgpackr.ts'),
};

module.exports = config;
