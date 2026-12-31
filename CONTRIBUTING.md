# Contributing

Contributions are always welcome, no matter how large or small!

## Development workflow

Use Node.js 22.24.0 for development and Yarn Classic 1.22.22. From a clean checkout, run these commands at the repository root:

```sh
nvm install
nvm use
corepack enable yarn
yarn --version
yarn bootstrap
```

`nvm` reads `.nvmrc`, and Corepack uses the Yarn version in `package.json`. If you manage Node and Yarn another way, verify their versions before running `yarn bootstrap`. The library's minimum Node version remains 20.19.0.

`yarn bootstrap` installs the root and `example/` dependencies in sequence with `--frozen-lockfile`, then exits. Both `yarn.lock` files must be up to date. Plain `yarn` installs only the root dependencies.

While developing, you can run the [example app](/example/) to test your changes. Any changes you make in your library's JavaScript code will be reflected in the example app without a rebuild. If you change any native code, then you'll need to rebuild the example app.

To start Expo, run the following command and press `w` to open the web example:

```sh
yarn example
```

Run the type checker, read-only linter and Jest suite before sending a change:

```sh
npm run typecheck
npm run lint
npm test
```

To fix formatting errors, run the following:

```sh
npm run lint:fix
```

### Commit message convention

We follow the [conventional commits specification](https://www.conventionalcommits.org/en) for our commit messages:

- `fix`: bug fixes, e.g. fix crash due to deprecated method.
- `feat`: new features, e.g. add new method to the module.
- `refactor`: code refactor, e.g. migrate from class components to hooks.
- `docs`: changes into documentation, e.g. add usage example for the module..
- `chore`: tooling changes, e.g. change CI config.

Our pre-commit hooks verify that your commit message matches this format when committing.

### Linting and tests

[ESLint](https://eslint.org/), [Prettier](https://prettier.io/), [TypeScript](https://www.typescriptlang.org/)

`npm test` runs [Jest](https://jestjs.io/) once with the React Native preset. Component tests use [React Native Testing Library](https://callstack.github.io/react-native-testing-library/). To run a single file, use `npm test -- tests/DateTimePicker.test.tsx`.

For a manual check, use Single mode with Time Picker off. Choose 2024, February and day 29. Verify that 29 is highlighted and the footer shows February 29, 2024 in the selected locale. The `onChange` argument should be `{ mode: 'single', date: '2024-02-29 00:00:00' }`.

### Publishing to npm

We use [release-it](https://github.com/release-it/release-it) to make it easier to publish new versions. It handles common tasks like bumping version based on semver, creating tags and releases etc.

To publish new versions, run the following:

```sh
yarn release:patch
// or
yarn release:minor
// or
yarn release:major
```

### Scripts

The `package.json` file contains various scripts for common tasks:

- `yarn bootstrap`: install the locked library and example dependencies.
- `yarn typecheck`: type-check files with TypeScript.
- `yarn lint`: check files with ESLint without modifying them.
- `yarn lint:fix`: apply ESLint fixes.
- `yarn test`: run the test suite once.
- `yarn example`: start Expo for the example app.

### Sending a pull request

> **Working on your first pull request?** You can learn how from this _free_ series: [How to Contribute to an Open Source Project on GitHub](https://app.egghead.io/playlists/how-to-contribute-to-an-open-source-project-on-github).

When you're sending a pull request:

- Prefer small pull requests focused on one change.
- Verify that linters and tests are passing.
- Review the documentation to make sure it looks good.
- Follow the pull request template when opening a pull request.
- For pull requests that change the API or implementation, discuss with maintainers first by opening an issue.
