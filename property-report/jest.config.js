// Jest for the widget's pure modules and source rules. Run from the client folder:
//   npx.cmd jest --config "your-extensions/widgets/property-report/jest.config.js"
// Paths are built from __dirname so the suite runs from any working folder.
const path = require('path')

module.exports = {
  rootDir: __dirname,
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  // Backups keep a copy of package.json; leave them out so Jest does not warn about two 'property-report' packages
  modulePathIgnorePatterns: ['<rootDir>/Claude outputs/', '<rootDir>/node_modules/'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: path.join(__dirname, 'tsconfig.jest.json'), diagnostics: false }]
  }
}
