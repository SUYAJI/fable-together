import manifest from "./recorded-narration.json"

export interface RecordedNarration {
  audioUrl: string
  durationSeconds: number
  // End time in seconds of each space-separated word. Empty when the text has no spaces.
  wordEnds: number[]
}

const stories = manifest.stories as Record<string, RecordedNarration>
const previews = manifest.previews as Record<string, string>

export function findRecordedNarration(storyId: number, voiceId: string, language: string): RecordedNarration | null {
  return stories[`${storyId}/${voiceId}/${language}`] ?? null
}

export function findRecordedPreview(voiceId: string, language: string): string | null {
  return previews[`${voiceId}/${language}`] ?? null
}

export function wordAt(wordEnds: number[], seconds: number): number {
  const index = wordEnds.findIndex((end) => seconds < end)
  return index === -1 ? Math.max(0, wordEnds.length - 1) : index
}
