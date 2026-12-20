# Fable Together

Fable Together is a storytelling app for families. You read and listen to bedtime stories, pick who narrates them (including a cloned voice of someone in the family), and switch the language a story is told in. I designed it and built the full-stack MVP for the founding team with Next.js, React, TypeScript, Supabase, and ElevenLabs.

[Live demo](https://fable-together.vercel.app/)

The live version runs entirely in the browser. The six narrators are recorded ahead of time with [Kokoro](https://github.com/hexgrad/kokoro), an open-source speech model, voice cloning walks through the steps without recording anything, and translations come with each story. Your profile, credits, quests, and notifications are saved in your browser, and Settings has a reset.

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

## Narration

The demo's narration lives in `public/audio/narration`. To record it again after changing a story or a voice, download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases), then:

```sh
pip install kokoro-onnx soundfile
python scripts/record-narration.py kokoro-v1.0.onnx voices-v1.0.bin
```

It needs ffmpeg. Kokoro has one French voice and three Spanish ones, so some narrators share a voice in those languages.
