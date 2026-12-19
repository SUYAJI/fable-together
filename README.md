# Fable Together

Fable Together is a storytelling app for families. You read and listen to bedtime stories, pick who narrates them (including a cloned voice of someone in the family), and switch the language a story is told in. I designed it and built the full-stack MVP for the founding team with Next.js, React, TypeScript, Supabase, and ElevenLabs.

[Live demo](https://fable-together.vercel.app/)

The live version runs entirely in the browser. Narration uses your browser's speech voices, voice cloning walks through the steps without recording anything, and translations come with each story. Your profile, credits, quests, and notifications are saved in your browser, and Settings has a reset.

## Running it

```sh
npm install
npm run dev
```

Then open [localhost:3000](http://localhost:3000). It runs in demo mode by default, so no API keys are needed. The full version, with Supabase for accounts and data and ElevenLabs for narration and voice cloning, switches on when the keys in `.env.example` are set in `.env.local` and `NEXT_PUBLIC_DEMO_MODE` is `false`. The database setup is in `migrations/`.

```sh
npm run test:demo
npm run lint
npm run build
```
