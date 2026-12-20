import Image from "next/image"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { languageClass, storyLanguage } from "@/lib/story-languages"

interface StoryVoiceCardProps {
  story: { id: number; title: string; thumbnail: string }
  voice: { id: string; name: string; avatar?: string }
  language: string
  /** Shown inside the player, where the card is not a link. */
  docked?: boolean
  className?: string
}

/**
 * One saved narration: a story read by a voice in a language.
 * The card face takes the language color.
 */
export function StoryVoiceCard({ story, voice, language, docked = false, className }: StoryVoiceCardProps) {
  const { nativeName, name } = storyLanguage(language)
  const body = (
    <>
      <div className="squircle relative">
        <Image src={story.thumbnail} alt="" fill className="object-cover" sizes="(max-width: 640px) 45vw, 280px" />
      </div>
      <h3 className="mx-1 mt-3 mb-3 text-lg leading-[1.08] font-extrabold lg:mt-4 lg:text-2xl">{story.title}</h3>
      <div className="mt-auto flex flex-wrap gap-1.5">
        <span className="pill bg-forest pl-1 text-cream">
          {voice.avatar ? (
            <Image src={voice.avatar} alt="" width={22} height={22} className="-mt-0.5 rounded-full" />
          ) : (
            <span className="w-1" />
          )}
          {voice.name}
        </span>
        <span className="pill text-forest shadow-[inset_0_0_0_2px_var(--forest)]" lang={language}>
          {nativeName}
        </span>
      </div>
    </>
  )
  const classes = cn(
    languageClass(language),
    "flex flex-col rounded-[1.25rem] bg-lang p-2.5 pb-3.5 text-forest lg:rounded-[1.625rem] lg:p-4 lg:pb-5",
    className,
  )
  if (docked) return <article className={classes}>{body}</article>
  return (
    <Link
      href={`/stories?story=${story.id}&voice=${voice.id}&language=${language}`}
      aria-label={`${story.title}, read by ${voice.name} in ${name}`}
      className={cn(classes, "card-story focus-visible:ring-ring focus-visible:ring-[3px] focus-visible:outline-none")}
    >
      {body}
    </Link>
  )
}
