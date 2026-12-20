import { demoStoryRepository } from "@/lib/services/demo/story-repository"
import { findRecordedNarration } from "@/lib/services/demo/recorded-narration"
import { demoVoiceRepository } from "@/lib/services/demo/voice-repository"

export type DemoNarrationPlayback = "audio" | "browser-speech"

export interface DemoNarrationRequest {
  storyId: number
  voiceId: string
  language: string
  speed: number
  text?: string
}

export interface DemoNarrationResult {
  success: true
  storyId: number
  voiceId: string
  voiceName: string
  language: string
  speed: number
  playback: DemoNarrationPlayback
  audioUrl?: string
  durationSeconds?: number
  wordEnds?: number[]
  text: string
  disclosure?: string
}

export const demoNarrationService = {
  async requestNarration(request: DemoNarrationRequest): Promise<DemoNarrationResult | null> {
    const [story, voice] = await Promise.all([
      demoStoryRepository.getById(request.storyId),
      demoVoiceRepository.getById(request.voiceId),
    ])

    if (!story || !voice) return null

    const asset = findRecordedNarration(request.storyId, request.voiceId, request.language)
    const text = request.text || story.body

    if (asset) {
      return {
        success: true,
        storyId: request.storyId,
        voiceId: request.voiceId,
        voiceName: voice.name,
        language: request.language,
        speed: request.speed,
        playback: "audio",
        audioUrl: asset.audioUrl,
        durationSeconds: asset.durationSeconds,
        wordEnds: asset.wordEnds,
        text,
      }
    }

    return {
      success: true,
      storyId: request.storyId,
      voiceId: request.voiceId,
      voiceName: voice.name,
      language: request.language,
      speed: request.speed,
      playback: "browser-speech",
      text,
      disclosure: "Browser narration preview",
    }
  },
}
