# ThinkR

**A Romanian-language study planner built for InfoEducație 2025** · Iulia Buhai

A student preparing for a computer science test can turn a chapter into daily tasks, time a study session, then practice with ten questions. ThinkR keeps the plan, study history and quiz results together so the student can decide what to review next.

![ThinkR desktop preview showing the binary search study plan](docs/desktop.png)

## Try a session in one minute

Run the following command from the project root and open [the local demo](http://127.0.0.1:8412/#demo).

```sh
python -m http.server 8412 --bind 127.0.0.1
```

1. Check **Urmărește pașii pe hârtie** to update the progress bar.
2. Select **Începe sesiunea**, then **Pauză** to try the focus timer.
3. Choose **Treci la test**. Try a wrong answer, then choose **Să fie sortat** to see why sorting matters.
4. Choose **Reia demo** to reset the example.

The sample uses fixed data in memory. It needs no credentials and makes no AI calls. For a single-file version you can open directly in a browser, run `npm run build` and open `dist/ThinkR-Demo.html`.

[Mobile preview](docs/mobile.png) · [Original competition documentation in Romanian](Documentatie_ThinkR.pdf)

## Signed-in experience

| Area | What a student can do |
| --- | --- |
| Dashboard | Generate a topic plan, reopen the last five plans, log sessions and set a daily goal. |
| Activity | Compare seven days of study, explore a 12-week heatmap, and earn XP and streaks. |
| Weekly planner | Schedule tasks using preferences and past session lengths, then open a task for details and resources. |
| Practice | Generate ten multiple-choice questions, review mistakes and request a follow-up lesson from quiz history. |
| Library | Read Romanian PDF guides and complete the study preferences questionnaire. |

## Architecture

```mermaid
flowchart TD
  Home[Landing page] --> Demo[In-memory demo]
  Home --> App[Browser modules]
  App --> Auth[Firebase Authentication]
  App --> DB[(Cloud Firestore)]
  App -->|ID token and study prompt| API[Netlify Functions]
  API -->|Verify token| Keys[Google public keys]
  API -->|Server-side API key| AI[OpenAI]
  AI --> Validate[Response validation]
  Validate --> App
```

The client uses HTML, CSS and JavaScript modules. The dashboard renders activity charts with native HTML and CSS. Firebase handles identity and persistence. The functions share token verification, request limits, model configuration and response checks in `netlify/lib/ai.js`. The client restricts lesson formatting and external resource links before rendering them.

## Run the full app

Use Node.js 22 or newer and npm. The static server above only serves files. Use Netlify Dev for function routes.

```sh
npm ci
npm test
npm run build
cp .env.example .env
```

1. Configure a Firebase web app with email/password authentication and Firestore. Replace the existing public web configuration in `auth/firebase.js` for your own project. Match `FIREBASE_PROJECT_ID` in the environment.
2. Set `OPENAI_API_KEY` in the local environment or Netlify function settings. Keep the key out of client files. The default `OPENAI_MODEL` is `gpt-5.4-nano`. Use a model available to your account that supports Chat Completions and JSON object responses.
3. Run `npx netlify-cli dev` and use the local URL it prints. Rebuild after static asset changes when serving from `dist`.
4. Register a test account. Save a plan, reload it, log a session and check quiz history. These operations use real services and AI generation can incur charges.

## Verification

- `npm test` checks request rejection, quiz and plan validation, local links, calendar dates and streak updates.
- `npm run build` copies an explicit list of browser assets to `dist` and builds the offline preview.
- For browser checks, install Python Playwright, set `CHROMIUM` to your Chromium executable, serve the build with `python -m http.server 8412 --bind 127.0.0.1 --directory dist`, and run `python spec/browser.py` in another terminal. This refreshes the screenshots and tests phone and desktop layouts, the demo, guest redirects, plan rendering and quiz scoring. Firebase and AI are simulated. The test does not validate production chart libraries or remote services.

## Deployment checklist

The Netlify configuration runs tests before building, publishes `dist` and bundles the five handlers in `netlify/functions`. The file-based quiz endpoint accepts text uploads and has no current upload screen.

- Configure Firebase authorized domains, password reset and Firestore indexes for filtered history queries.
- Review Firestore rules in the target project. Profiles use `users/{uid}`, onboarding uses `userData/{uid}`, and most activity documents include a `userId` field. Protect private records. The existing leaderboard reads other users' profile and streak records. Use a separate public projection before allowing cross-user access to profile data.
- Verify model access and set usage limits before public registration. Authentication alone does not impose a per-user quota.
- Test the deployment with a dedicated account. Confirm that plans persist, email recovery works and AI results display correctly. Verify generated explanations and resource links against course materials.

### First live test

Set a new project key as OPENAI_API_KEY in Netlify for the Functions runtime, then redeploy. For a private test, set AI_ALLOWED_UIDS to your Firebase Authentication UID before deploying. Leaving this optional value empty allows every authenticated account to generate content. This project has a token cap per response and no per-user daily quota.

Sign in to the deployed app, open the dashboard and request a one-day plan for one subject. The offline preview only simulates generation. For failures, inspect the generatePlan response in the Network tab and the corresponding Netlify function log. Never share Authorization headers, API keys or raw network exports.
