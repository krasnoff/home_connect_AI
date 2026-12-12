# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

The app bundles `assets/models/mobile_actions_q8_ekv1024.litertlm` using Metro's
`litertlm` asset extension. The login screen prepares this local asset with
`expo-asset` and enables login once its local URI is available. The chat screen uses this local URI with the native LiteRT-LM runtime. No Hugging Face URL is required.

Restart Metro with `npx expo start --clear` after changing its configuration.
During development the asset may be fetched from Metro; an installed release
build includes it. Create a new app build to ship the bundled model.

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## On-device chat

After login, `/chat` loads the bundled FunctionGemma model using LiteRT-LM.
The local Expo module in `modules/litert-lm` autolinks into Android builds and
pins `litertlm-android` to 0.16.1 for compatibility with Expo's Kotlin compiler.
Initialization and inference run on a serial background worker. Conversation
history stays in memory until New chat, logout, or leaving the screen.

Build and install the Android app after pulling this change:

```bash
npx expo run:android
```

Expo Go cannot load this custom native module. iOS and web show an availability
message; their inference runtimes are not implemented. Test inference on a
compatible physical Android device. Native compilation alone does not verify
that the bundled model can run on a particular device.

The bundled `mobile_actions_q8_ekv1024.litertlm` model specializes in mobile
actions rather than general conversation. The engine registers `getHomeAppliances`, a tool with no arguments. When called,
the app sends `GET ${EXPO_PUBLIC_BASE_URL}/api/homeappliances` with the current
auth context's Bearer access token, validates the response, stores it in
`HomeAppliancesProvider`, and returns the result to the model. The base URL may
include a trailing slash; set it to `https://simulator.home-connect.com/`.
Use `useHomeAppliances()` to access `appliances` (the full `HomeapplianceObj`),
`isLoading`, `error`, or call `getHomeAppliances()` directly. Appliance state
clears on logout or credential changes. API failures are returned as tool errors;
unknown tools are never executed. Each turn allows up to three tool rounds. Input is limited to 2,000 characters and each reply to 256 tokens.
The conversation instructs the model to fetch fresh data with `getHomeAppliances`
for every appliance-list request, including repeated requests in the same chat.
Development logs report each dispatched call and successful fetch without logging
credentials or appliance data. To verify on Android, start a new chat and send
`I want a list of all my applices` twice, waiting for each reply. Confirm a new
`[chat] Calling getHomeAppliances for this request.` and successful-fetch log for
each turn. This is a model instruction, not an application-enforced guarantee.
On-device verification on a Pixel 8a (2026-12-12): three identical requests in a
fresh chat produced no tool call on turn 1 (the model incorrectly requested a
user name), then separate successful fresh fetches on turns 2 and 3. Turn 3
failed while processing the tool result with `Prefill input length exceeds
available state entries (remaining capacity: 80)`. The instruction alone does
not make this bundled model reliable for every request or long conversations.
The model uses a 1,024-token context; start a new chat if it fills up. Model
loading and generation failures offer a reload that clears the conversation.

Runtime API reference: https://github.com/google-ai-edge/LiteRT-LM/blob/v0.16.1/docs/api/kotlin/getting_started.md
