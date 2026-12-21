"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { ArrowLeft, Pause, Play } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { AudioPlayer } from "@/components/audio-player"
import { wordAt } from "@/lib/services/demo/recorded-narration"
import { getDemoState, setDemoPlayerLayout } from "@/lib/services/demo/state"
import { getLanguageData } from "@/lib/language-codes"
import { cn } from "@/lib/utils"
import { createBrowserNarration, getBrowserNarrationUnavailableMessage, isBrowserNarrationAvailable } from "@/lib/browser-narration"

interface Creator {
  id: string
  name: string
  role: "Author" | "Illustrator" | "Musician"
  avatar?: string
  bio?: string
}

export interface PlayerStory {
  id: number
  title: string
  thumbnail: string
  creators: Creator[]
  body?: string
}

export interface PlayerNarration {
  playback: "audio" | "browser-speech"
  audioUrl?: string
  wordEnds?: number[]
  text: string
  voiceName: string
  speed: number
  voiceId?: string
  language?: string
  disclosure?: string
  /** True when this story, voice and language had been narrated before. */
  alreadySaved?: boolean
}

type PlayerLayout = "read" | "listen"

const SENTENCE = /[^.!?。！？।]+[.!?。！？।]+['’”"]?\s*/g

// Sentence each word belongs to, so the current sentence can be shown and counted.
function sentenceOfEachWord(text: string) {
  const sentences = text.match(SENTENCE) ?? [text]
  const wordSentence: number[] = []
  sentences.forEach((sentence, index) => {
    sentence.trim().split(/\s+/).filter(Boolean).forEach(() => wordSentence.push(index))
  })
  return { count: sentences.length, wordSentence, lengths: sentences.map((sentence) => sentence.length) }
}

interface StoryPlayerModalProps {
  story: PlayerStory
  narration: PlayerNarration | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function StoryPlayerModal({ story, narration, open, onOpenChange }: StoryPlayerModalProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const [isBrowserPlaying, setIsBrowserPlaying] = useState(false)
  const [isBrowserPaused, setIsBrowserPaused] = useState(false)
  const [isBrowserPreparing, setIsBrowserPreparing] = useState(false)
  const [browserMessage, setBrowserMessage] = useState<string | null>(null)
  const [highlightedWord, setHighlightedWord] = useState(0)
  const [progress, setProgress] = useState(0)
  const [layout, setLayout] = useState<PlayerLayout>("read")
  const textRef = useRef<HTMLDivElement>(null)

  const stopBrowserNarration = () => {
    if (isBrowserNarrationAvailable()) window.speechSynthesis.cancel()
    utteranceRef.current = null
    setIsBrowserPlaying(false)
    setIsBrowserPaused(false)
  }

  useEffect(() => () => stopBrowserNarration(), [])

  useEffect(() => {
    setLayout(getDemoState().preferences.playerLayout)
  }, [])

  const chooseLayout = (next: PlayerLayout) => {
    setLayout(next)
    setDemoPlayerLayout(next)
  }

  useEffect(() => {
    if (!open) {
      audioRef.current?.pause()
      stopBrowserNarration()
    }
  }, [open])

  const handleBrowserPlayback = async () => {
    if (!narration || narration.playback !== "browser-speech" || !isBrowserNarrationAvailable()) return

    if (isBrowserPlaying && !isBrowserPaused) {
      window.speechSynthesis.pause()
      setIsBrowserPaused(true)
      return
    }
    if (isBrowserPaused) {
      window.speechSynthesis.resume()
      setIsBrowserPaused(false)
      return
    }

    setBrowserMessage(null)
    setIsBrowserPreparing(true)
    const utterance = await createBrowserNarration(narration.text, narration.speed, narration.voiceId, narration.language)
    setIsBrowserPreparing(false)
    if (!utterance) {
      setBrowserMessage(getBrowserNarrationUnavailableMessage(narration.language))
      return
    }
    utterance.onend = () => {
      setIsBrowserPlaying(false)
      setIsBrowserPaused(false)
      setHighlightedWord(0)
    }
    utterance.onerror = () => {
      setIsBrowserPlaying(false)
      setIsBrowserPaused(false)
    }
    utterance.onboundary = (event) => {
      const wordsBeforeBoundary = narration.text.slice(0, event.charIndex).trim().split(/\s+/).filter(Boolean).length
      setHighlightedWord(wordsBeforeBoundary)
    }
    window.speechSynthesis.cancel()
    utteranceRef.current = utterance
    window.speechSynthesis.speak(utterance)
    setIsBrowserPlaying(true)
  }

  const wordEnds = narration?.wordEnds
  const speed = narration?.speed ?? 1
  const followAudio = useCallback(
    (seconds: number) => {
      if (audioRef.current && audioRef.current.playbackRate !== speed) audioRef.current.playbackRate = speed
      if (wordEnds?.length) setHighlightedWord(wordAt(wordEnds, seconds))
      const total = audioRef.current?.duration
      if (total) setProgress(seconds / total)
    },
    [wordEnds, speed],
  )
  const applySpeed = useCallback(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed
  }, [speed])

  useEffect(() => {
    setHighlightedWord(0)
    setProgress(0)
  }, [narration])

  useEffect(() => {
    if (!textRef.current || highlightedWord < 1) return
    textRef.current.querySelectorAll(".word")[highlightedWord]?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [highlightedWord])

  const isAudioNarration = narration?.playback === "audio" && Boolean(narration.audioUrl)
  const browserUnavailable = narration?.playback === "browser-speech" && !isBrowserNarrationAvailable()
  const playerText = narration?.text || story.body || ""
  const words = useMemo(() => playerText.split(" "), [playerText])
  const sentences = useMemo(() => sentenceOfEachWord(playerText), [playerText])
  const hasWordTiming = words.length > 1
  // Chinese has no spaces to time words by, so its sentence comes from how far the audio has played.
  const currentSentence = hasWordTiming
    ? (sentences.wordSentence[highlightedWord] ?? 0)
    : (() => {
        let seen = 0
        const target = progress * playerText.length
        const index = sentences.lengths.findIndex((length) => (seen += length) > target)
        return index === -1 ? sentences.count - 1 : index
      })()
  const language = narration?.language ?? "en"
  const languageName = getLanguageData(language)?.nativeName ?? language
  const savedNote = narration?.alreadySaved ? "Saved narration" : "New narration, now saved"

  const sentenceRow = (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label={`Sentence ${currentSentence + 1} of ${sentences.count}`}>
      {Array.from({ length: sentences.count }, (_, index) => (
        <li
          key={index}
          className={cn(
            "rounded-[3px]",
            index === currentSentence
              ? "h-5 w-5 rounded-[5px] bg-action"
              : cn("h-3 w-3", index < currentSentence ? "bg-lang" : "bg-[#3d6a52]"),
          )}
        />
      ))}
    </ol>
  )

  const controls = isAudioNarration ? (
    <AudioPlayer
      src={narration!.audioUrl!}
      audioRef={audioRef}
      onTimeUpdate={followAudio}
      onPlay={applySpeed}
      className="bg-transparent p-0"
    />
  ) : null

  const storyText = (
    <div
      ref={textRef}
      lang={language}
      className={cn("story-prose", layout === "read" ? "text-center sm:text-2xl sm:leading-[1.6]" : "sm:text-2xl sm:leading-[1.55]")}
      aria-label="Story text"
    >
      {hasWordTiming
        ? words.map((word, index) => (
            <span
              key={`${word}-${index}`}
              className={cn(
                "word mr-1.5 inline-block transition-colors",
                index === highlightedWord
                  ? "-ml-2 mr-[-0.125rem] rounded-full bg-lang px-2 font-bold text-forest"
                  : sentences.wordSentence[index] === currentSentence
                    ? ""
                    : "text-muted-foreground",
              )}
            >
              {word}
            </span>
          ))
        : (playerText.match(SENTENCE) ?? [playerText]).map((sentence, index) => (
            <span key={index} className={index === currentSentence ? "" : "text-muted-foreground"}>
              {sentence}
            </span>
          ))}
    </div>
  )

  const meta = narration && (
    <p className="text-sm text-muted-foreground sm:text-base">
      {narration.voiceName} · <span lang={language}>{languageName}</span> · {narration.speed.toFixed(2)}x
    </p>
  )

  const browserSpeech = narration?.playback === "browser-speech" && (
    <div className="space-y-3 rounded-2xl border p-4 text-left">
      <p className="text-sm font-medium">{narration.disclosure || "Browser narration preview"}</p>
      <p className="text-sm text-muted-foreground">Uses a matching system voice for the selected language. Seeking is unavailable during browser playback.</p>
      {browserUnavailable ? (
        <p className="text-sm text-destructive">Browser narration is not available in this browser.</p>
      ) : (
        <Button disabled={isBrowserPreparing} onClick={handleBrowserPlayback} aria-label={isBrowserPlaying && !isBrowserPaused ? "Pause browser narration" : "Play browser narration"}>
          {isBrowserPlaying && !isBrowserPaused ? <Pause className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
          {isBrowserPreparing ? "Checking voice..." : isBrowserPlaying && !isBrowserPaused ? "Pause" : isBrowserPaused ? "Resume" : "Play narration"}
        </Button>
      )}
      {browserMessage && <p className="text-sm text-muted-foreground" role="status">{browserMessage}</p>}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className={cn(`lang-${language}`, "modal-content max-w-full mx-4 sm:max-w-2xl lg:max-w-4xl xl:max-w-6xl max-h-[calc(100vh-4rem)] overflow-y-auto p-0 fixed top-4 sm:top-8 lg:top-20 left-1/2 translate-x-[-50%] translate-y-0")}>
        <DialogHeader className="sr-only">
          <DialogTitle>Story Player</DialogTitle>
          <DialogDescription>Listen and control playback</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3 p-4 sm:px-6">
          <button onClick={() => onOpenChange(false)} className="flex items-center gap-2 rounded-full border px-4 py-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label="Close story player">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="text-sm font-bold">Back</span>
          </button>
          {/* Two layouts for the same player. Phones only have room for the bar. */}
          <div className="hidden rounded-full border-2 border-foreground p-1 md:flex" role="group" aria-label="Player layout">
            {(["read", "listen"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={layout === option}
                onClick={() => chooseLayout(option)}
                className={cn(
                  "rounded-full px-4 py-1 text-sm font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  layout === option && "bg-primary text-primary-foreground",
                )}
              >
                {option === "read" ? "Read along" : "Listen"}
              </button>
            ))}
          </div>
        </div>

        {/* Listen: the player sits beside the text (wide screens only) */}
        {layout === "listen" && (
          <div className="hidden gap-8 px-6 pb-8 md:grid md:grid-cols-[19rem_1fr] lg:grid-cols-[22rem_1fr] lg:gap-12">
            <section className="on-forest self-start rounded-[2.5rem] p-5" aria-label="Story player controls">
              <div className="rounded-[1.75rem] bg-lang p-3.5 pb-4 text-forest">
                <div className="squircle relative">
                  <Image src={story.thumbnail || "/placeholder.svg"} alt="" fill className="object-cover" sizes="320px" priority />
                </div>
                <p className="mt-3 text-xs font-bold uppercase tracking-wide opacity-70">Now playing</p>
                <h3 className="text-2xl leading-[1.08] font-extrabold">{story.title}</h3>
                {narration && (
                  <p className="mt-1 text-sm font-bold">
                    {narration.voiceName} · <span lang={language}>{languageName}</span> · {narration.speed.toFixed(2)}x
                  </p>
                )}
              </div>
              {isAudioNarration && (
                <div className="mt-5 space-y-4 px-1">
                  {sentenceRow}
                  {controls}
                  <p className="text-sm font-bold text-lang">{savedNote}</p>
                </div>
              )}
            </section>
            <section className="min-w-0 pt-2">
              {browserSpeech}
              {!narration && <p className="rounded-xl bg-muted/30 p-4 text-sm text-muted-foreground">Narration is not available yet.</p>}
              {storyText}
            </section>
          </div>
        )}

        {/* Read along: the text is centered and the player is a bar underneath */}
        <div className={cn(layout === "listen" && "md:hidden")}>
          <section className="mx-auto max-w-3xl space-y-5 px-5 pb-8 text-center sm:px-8">
            <div>
              <p className="eyebrow mb-1">Now playing</p>
              <h3 className="text-3xl leading-[1.05] font-extrabold sm:text-5xl">{story.title}</h3>
              <div className="mt-2">{meta}</div>
            </div>
            {browserSpeech}
            {!narration && <p className="rounded-xl bg-muted/30 p-4 text-sm text-muted-foreground">Narration is not available yet.</p>}
            {storyText}
          </section>
          {isAudioNarration && (
            <section className="sticky bottom-0 p-3 sm:p-4" aria-label="Story player controls">
              <div className="on-forest grid items-center gap-x-4 gap-y-3 rounded-[1.75rem] p-3 sm:grid-cols-[auto_1fr_auto] sm:rounded-[2rem] sm:pr-6">
                <div className="squircle relative hidden w-16 shrink-0 ring-4 ring-lang sm:block">
                  <Image src={story.thumbnail || "/placeholder.svg"} alt="" fill className="object-cover" sizes="64px" />
                </div>
                {controls}
                <div className="flex items-center justify-between gap-4 px-2 sm:flex-col sm:items-end sm:gap-1.5 sm:px-0">
                  {sentenceRow}
                  <p className="text-xs font-bold whitespace-nowrap text-lang sm:text-sm">{savedNote}</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
