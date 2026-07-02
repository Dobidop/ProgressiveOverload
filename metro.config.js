const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Allow importing .sql files (Drizzle migrations) through Metro.
config.resolver.sourceExts.push('sql');

module.exports = config;
