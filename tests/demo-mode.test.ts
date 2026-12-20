import assert from "node:assert/strict"
import test from "node:test"

import { getAppMode, resolveAppMode } from "../src/lib/app-mode"
import { loadBrowserVoices, selectBrowserVoice } from "../src/lib/browser-narration"
import { demoClientServices } from "../src/lib/services/demo/client-services"
import { DEMO_PROFILE, DEMO_USER } from "../src/lib/services/demo/fixtures"
import { demoStoryRepository, getDemoStoryTranslation } from "../src/lib/services/demo/story-repository"
import { demoNarrationService } from "../src/lib/services/demo/narration"
import { demoVoiceRepository } from "../src/lib/services/demo/voice-repository"
import { DEMO_STATE_KEY, createDemoVoice, deleteDemoVoice, getDemoCounts, getDemoState, getDemoVoices, recordDemoAction, resetDemoState, setDemoPreferredVoice } from "../src/lib/services/demo/state"

function memoryStorage() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
}

test("application mode defaults to demo when the mode flag and credentials are absent", () => {
  assert.equal(resolveAppMode({}), "demo")
})

test("demo services return the deterministic user and profile without credentials", async () => {
  assert.deepEqual(await demoClientServices.auth.getCurrentUser(), DEMO_USER)
  assert.deepEqual(await demoClientServices.profiles.getProfile(DEMO_USER.id), DEMO_PROFILE)
})

test("demo story repository returns the three stories", async () => {
  const stories = await demoStoryRepository.list()

  assert.deepEqual(
    stories.map(({ id, title }) => ({ id, title })),
    [
      { id: 1, title: "The Adventure Begins" },
      { id: 2, title: "The Mystery Unfolds" },
      { id: 3, title: "The Enchanted Forest" },
    ],
  )
  assert.equal((await demoStoryRepository.getById(1))?.title, "The Adventure Begins")
})

test("Demo Mode requires no production-service environment variables", async () => {
  const names = [
    "NEXT_PUBLIC_DEMO_MODE",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "ELEVENLABS_API_KEY",
    "GOOGLE_TRANSLATE_API_KEY",
    "GOOGLE_CLOUD_API_KEY",
  ] as const
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]))

  try {
    names.forEach((name) => delete process.env[name])
    assert.equal(getAppMode(), "demo")
    assert.deepEqual(await demoClientServices.auth.getCurrentUser(), DEMO_USER)
    assert.equal((await demoStoryRepository.list()).length, 3)
  } finally {
    names.forEach((name) => {
      const value = previous[name]
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    })
  }
})

test("demo voice repository returns the same voices every time", async () => {
  const voices = await demoVoiceRepository.list()

  assert.equal(voices.length, 6)
  assert.deepEqual(
    voices.map((voice) => voice.id),
    ["demo-voice-warm", "demo-voice-gentle", "demo-voice-bright", "demo-voice-calm", "demo-voice-wise", "demo-voice-playful"],
  )
  assert.equal(voices.every((voice) => voice.languages.join(",") === "en,es,fr,zh,hi"), true)
})

test("browser narration selects only voices matching the requested language", () => {
  const englishVoice = { lang: "en-US", name: "English", voiceURI: "english", default: true, localService: true } as SpeechSynthesisVoice
  const spanishVoice = { lang: "es-MX", name: "Spanish", voiceURI: "spanish", default: false, localService: true } as SpeechSynthesisVoice

  assert.equal(selectBrowserVoice([englishVoice, spanishVoice], "es"), spanishVoice)
  assert.equal(selectBrowserVoice([englishVoice], "fr"), null)
})

test("browser voice loading waits for the voiceschanged event", async () => {
  const frenchVoice = { lang: "fr-FR", name: "French", voiceURI: "french", default: false, localService: true } as SpeechSynthesisVoice
  let voices: SpeechSynthesisVoice[] = []
  let notifyVoicesChanged: () => void = () => undefined
  const synthesis = {
    getVoices: () => voices,
    addEventListener: (_type: string, listener: () => void) => { notifyVoicesChanged = listener },
    removeEventListener: () => undefined,
  } as unknown as SpeechSynthesis

  const loading = loadBrowserVoices(synthesis, 100)
  voices = [frenchVoice]
  notifyVoicesChanged()

  assert.deepEqual(await loading, [frenchVoice])
})

test("library narrators play recorded narration with word timings", async () => {
  const narration = await demoNarrationService.requestNarration({
    storyId: 1,
    voiceId: "demo-voice-warm",
    language: "en",
    speed: 1,
  })

  assert.equal(narration?.playback, "audio")
  assert.match(narration?.audioUrl ?? "", /^\/audio\/narration\/.+\.mp3$/)
  assert.equal(narration?.wordEnds?.length, narration?.text.split(" ").length)
  assert.equal(narration?.voiceName, "Warm Storyteller")
})

test("a language with no recording falls back to browser narration", async () => {
  const narration = await demoNarrationService.requestNarration({
    storyId: 1,
    voiceId: "demo-voice-warm",
    language: "de",
    speed: 1,
  })

  assert.equal(narration?.playback, "browser-speech")
  assert.equal(narration?.audioUrl, undefined)
})

test("demo narration needs no ElevenLabs environment variable", async () => {
  const previous = process.env.ELEVENLABS_API_KEY
  delete process.env.ELEVENLABS_API_KEY

  try {
    const narration = await demoNarrationService.requestNarration({
      storyId: 2,
      voiceId: "demo-voice-gentle",
      language: "en",
      speed: 1,
    })
    assert.equal(narration?.success, true)
    assert.equal(narration?.playback, "audio")
  } finally {
    if (previous === undefined) delete process.env.ELEVENLABS_API_KEY
    else process.env.ELEVENLABS_API_KEY = previous
  }
})

test("demo state starts deterministic and awards a quest only once", () => {
  const initial = resetDemoState()
  assert.equal(initial.credits.available, 150)
  assert.equal(initial.quests.find((quest) => quest.id === "story_opened")?.status, "not_started")
  recordDemoAction("story_opened")
  const completed = getDemoState()
  assert.equal(completed.credits.available, 160)
  assert.equal(completed.quests.find((quest) => quest.id === "story_opened")?.status, "completed")
  recordDemoAction("story_opened")
  assert.equal(getDemoState().credits.available, 160)
})

test("preferred voice and Demo Voice metadata persist across repository reads and reset safely", () => {
  const storage = memoryStorage()
  resetDemoState(storage)
  const state = getDemoState(storage)
  storage.setItem(DEMO_STATE_KEY, JSON.stringify({ ...state, preferredVoiceId: "demo-voice-gentle" }))
  assert.equal(getDemoState(storage).preferredVoiceId, "demo-voice-gentle")
  // The schema keeps no recording or upload values.
  assert.equal("recordedAudio" in getDemoState(storage), false)
  assert.equal("selectedFileUrl" in getDemoState(storage), false)
  resetDemoState(storage)
  assert.equal(getDemoState(storage).preferredVoiceId, "demo-voice-warm")
  assert.equal(getDemoState(storage).createdVoice, null)

  resetDemoState()
  const created = createDemoVoice()
  assert.equal(created.name, "Demo Voice")
  assert.equal(getDemoState().createdVoice?.provider, "browser-speech")
  assert.equal("recordedAudio" in created, false)
  resetDemoState()
  assert.equal(getDemoState().createdVoice, null)
})

test("each quest awards its credits once and reset restores the starting balance", () => {
  resetDemoState()
  const actions = ["story_opened", "voice_previewed", "narration_created", "demo_voice_created"] as const
  const balances = [160, 170, 190, 210]

  actions.forEach((action, index) => {
    if (action === "demo_voice_created") createDemoVoice()
    else recordDemoAction(action)
    assert.equal(getDemoState().credits.available, balances[index])
    recordDemoAction(action)
    assert.equal(getDemoState().credits.available, balances[index])
  })

  assert.equal(getDemoState().quests.filter((quest) => quest.status === "completed").length, 4)
  const reset = resetDemoState()
  assert.equal(reset.credits.available, 150)
  assert.equal(reset.credits.total, 150)
  assert.equal(reset.quests.every((quest) => quest.status === "not_started"), true)
})

test("Demo Voice creation changes library counts and deletion restores a safe preferred voice", () => {
  resetDemoState()
  assert.deepEqual(getDemoCounts(), { stories: 3, voices: 6 })
  const created = createDemoVoice({ name: "Campfire Voice", description: "A local test voice.", tags: ["Family"] })
  assert.equal(created.name, "Campfire Voice")
  assert.equal(getDemoVoices().length, 7)
  assert.equal(getDemoState().preferredVoiceId, "demo-voice-created")

  setDemoPreferredVoice("demo-voice-created")
  deleteDemoVoice()
  assert.deepEqual(getDemoCounts(), { stories: 3, voices: 6 })
  assert.equal(getDemoState().createdVoice, null)
  assert.equal(getDemoState().preferredVoiceId, "demo-voice-warm")
})

test("fixed demo stories resolve stored translations without a translation service", () => {
  const english = getDemoStoryTranslation(1, "en")
  const spanish = getDemoStoryTranslation(1, "es")
  const french = getDemoStoryTranslation(2, "fr")

  assert.ok(english?.startsWith("Once upon a time"))
  assert.ok(spanish?.includes("Érase una vez"))
  assert.ok(french?.includes("phare"))
  assert.equal(getDemoStoryTranslation(1, "unsupported"), english)
})
