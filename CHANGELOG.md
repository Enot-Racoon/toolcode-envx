# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2025-12-12

### Added

- Initial release of envx
- Type-safe configuration loading with Zod schema validation
- Support for JSON, YAML, and TOML configuration files
- Deep merging of multiple configuration files
- Environment variable expansion with `${VAR}` and `${VAR:-default}` syntax
- Hot reload/watch mode for configuration changes
- Synchronous and asynchronous loading APIs (`loadConfig` and `loadConfigSync`)
- CLI tool for validating and printing configurations
  - `envx validate` - Check if config files are valid
  - `envx print` - Print merged configuration (with secret redaction)
- Process.env synchronization for legacy library compatibility
- Comprehensive test coverage
- Security features:
  - Path traversal protection in CLI
  - Variable name validation to prevent injection attacks
  - Recursion depth limits to prevent infinite loops

### Features

- **Type Safety**: Full TypeScript support with inferred types from Zod schemas
- **Multiple Formats**: Support for JSON, YAML, and TOML configuration files
- **Deep Merging**: Merge multiple config files with deep merge strategy
- **Environment Expansion**: Bash-style variable substitution in config values
- **Hot Reload**: Watch configuration files and automatically reload on changes
- **CLI Tools**: Command-line tools for validation and debugging
- **Security**: Built-in protections against common security vulnerabilities

[0.1.0]: https://github.com/yourusername/envx/releases/tag/v0.1.0

