/**
 * The test suite of the package — every case replays what PHP gave for the same value, measured there and kept in
 * `tests/support/fixtures`.
 *
 * The tests run as ES modules (`--experimental-vm-modules` in `npm test`, `useESM` here), as the package is one. The
 * spec files are in `tests/`.
 */
export default {
    moduleFileExtensions: ['js', 'json', 'ts'],
    rootDir: '.',
    roots: ['<rootDir>/tests'],
    testRegex: '.*\\.spec\\.ts$',
    extensionsToTreatAsEsm: ['.ts'],
    transform: {
        '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.spec.json', useESM: true }],
    },
    testEnvironment: 'node',
};
