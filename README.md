# Make Times Forward

Display the (linear) schedule of an event. No backend, pure browser application that can run completely offline once it
is loaded.

## Usage

All data lives in LocalStorage. Create or modify your schedule in edit mode, show it in display mode, it's that simple!

You can even play a sound when the next schedule item starts. You can also turn that off because sound can be annoying.
In case you speak German, you will also be annoyed by the horrible pun that gave this app its name.

## Project Setup

```sh
pnpm install
```

### Compile and Hot-Reload for Development

```sh
pnpm dev
```

### Type-Check, Compile and Minify for Production

```sh
pnpm build
```

### Run Unit Tests with [Vitest](https://vitest.dev/)

```sh
pnpm test
```

### Run End-to-End Tests with [Playwright](https://playwright.dev/)

Runs against the containerized app (needs Docker): builds the image,
brings it up via compose, tears it down afterwards.

```sh
pnpm e2e
```

### Lint with [ESLint](https://eslint.org/)

```sh
pnpm lint
```

## Attribution

- [Productivity icons created by monkik - Flaticon](https://www.flaticon.com/free-icons/productivity)
- [Single Ding Dong Tubular Bell by Alexander - Orange Free Sounds](https://orangefreesounds.com/single-ding-dong-tubular-bell/)
