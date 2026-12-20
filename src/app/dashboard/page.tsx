"use client"

import { useEffect, useState } from "react"
import { DashboardQuests } from "@/components/dashboard-quests"
import Link from "next/link"
import Image from "next/image"
import { AppHeader } from "@/components/app-header"
import { Button } from "@/components/ui/button"
import { MessageSquare } from "lucide-react"
import { StoryVoiceCard } from "@/components/story-voice-card"
import { PixelIcon } from "@/components/pixel-icon"
import { DEMO_STORIES as stories } from "@/lib/services/demo/story-repository"
import { getClientServices } from "@/lib/services/client"
import { DashboardContentWrapper } from "@/components/dashboard-content-wrapper"
import { DashboardNavigationProgress } from "@/components/dashboard-navigation-progress"
import { NewsTicker } from "@/components/news-ticker"
import { DashboardTutorial } from "@/components/dashboard-tutorial"
import { AnimatedCounter } from "@/components/animated-counter"
import { FeedbackModal } from "@/components/feedback-modal"
import { isDemoMode } from "@/lib/app-mode"
import { getDemoState, getDemoVoices, subscribeDemoState, type DemoCard } from "@/lib/services/demo/state"

interface UserProfile {
  id: string
  display_name: string
  avatar_url?: string
  first_name?: string
}

export default function DashboardPage() {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [creditsRemaining, setCreditsRemaining] = useState<number>(150)
  const [storiesCount, setStoriesCount] = useState<number>(0)
  const [voicesCount, setVoicesCount] = useState<number>(0)
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false)
  const [cards, setCards] = useState<DemoCard[]>([])
  const [voices, setVoices] = useState<ReturnType<typeof getDemoVoices>>([])
  useEffect(() => {
    if (isDemoMode()) {
      const syncDemoDashboard = () => {
        const demo = getDemoState()
        const firstName = demo.profile.display_name.split(" ")[0] || "Fable"
        setUser({ id: demo.profile.id, display_name: demo.profile.display_name, avatar_url: demo.profile.avatar_url, first_name: firstName })
        setCreditsRemaining(demo.credits.available)
        setStoriesCount(3)
        setVoicesCount(getDemoVoices().length)
        setCards(demo.cards)
        setVoices(getDemoVoices())
        setLoading(false)
      }
      syncDemoDashboard()
      return subscribeDemoState(syncDemoDashboard)
    }
    async function fetchUserData() {
      try {
        const services = getClientServices()
        const authUser = await services.auth.getCurrentUser()
        
        if (!authUser) {
          // No authenticated user
          setLoading(false)
          return
        }

        const profile = await services.profiles.getProfile(authUser.id)

        // Get display name with proper fallback: profile.display_name -> first_name -> first + last -> email username -> "User"
        const getDisplayName = () => {
          if (profile?.display_name) return profile.display_name
          if (authUser.user_metadata?.first_name) {
            return authUser.user_metadata.first_name
          }
          if (authUser.user_metadata?.first_name && authUser.user_metadata?.last_name) {
            return `${authUser.user_metadata.first_name} ${authUser.user_metadata.last_name}`
          }
          return authUser.email?.split('@')[0] || 'User'
        }

        // Get first name for welcome message
        const getFirstName = () => {
          if (authUser.user_metadata?.first_name) {
            return authUser.user_metadata.first_name
          }
          if (profile?.display_name) {
            // Extract first name from display name
            const parts = profile.display_name.trim().split(' ')
            return parts[0]
          }
          if (authUser.email) {
            return authUser.email.split('@')[0]
          }
          return 'User'
        }

        const displayName = getDisplayName()
        const firstName = getFirstName()
        
        if (!profile) {
          setUser({
            id: authUser.id,
            display_name: displayName,
            avatar_url: authUser.user_metadata?.avatar_url,
            first_name: firstName
          })
        } else {
          setUser({
            ...profile,
            display_name: displayName, // Use computed display name
            first_name: firstName
          })
          // Set available credits for stat card
          if (profile.available_credits !== null && profile.available_credits !== undefined) {
            setCreditsRemaining(profile.available_credits)
          }
        }
      } catch (error) {
        console.error('Error fetching user data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchUserData()

    // Fetch credits periodically to keep it updated
    const fetchCredits = async () => {
      try {
        const response = await fetch("/api/user/credits")
        if (response.ok) {
          const data = await response.json()
          setCreditsRemaining(data.available || 150)
        } else {
          // Handle non-OK responses gracefully - keep existing value or use default
          // Don't update creditsRemaining on error to avoid overwriting with 0
        }
      } catch (error) {
        // Network errors - keep existing credits value
        // Only log in development
        if (process.env.NODE_ENV === 'development') {
          console.error("Error fetching credits:", error)
        }
      }
    }

    fetchCredits()
    const creditsInterval = setInterval(fetchCredits, 30000) // Update every 30 seconds

    // Fetch library counts (stories and voices)
    const fetchLibraryCounts = async () => {
      try {
        const response = await fetch("/api/library/counts")
        if (response.ok) {
          const data = await response.json()
          setStoriesCount(data.stories ?? 0)
          setVoicesCount(data.voices ?? 0)
        }
      } catch (error) {
        console.error("Error fetching library counts:", error)
      }
    }

    fetchLibraryCounts()

    return () => clearInterval(creditsInterval)
  }, [])

  if (loading) {
    return (
      <div className="flex h-screen">
        <div className="flex flex-1 flex-col overflow-hidden">
          <AppHeader />
          <main className="flex-1 overflow-y-auto bg-background">
            <div className="mx-auto max-w-7xl p-6">
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                  <p className="text-muted-foreground">Loading...</p>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    )
  }


  return (
    <div className="flex h-screen">
      <div className="flex flex-1 flex-col overflow-hidden">
        <AppHeader user={user} />
        <NewsTicker />
        <main id="main-content" className="flex-1 overflow-y-auto relative bg-background" role="main" tabIndex={-1}>
          <DashboardNavigationProgress />
          <DashboardContentWrapper>
            <div className="mx-auto max-w-full px-4 sm:max-w-4xl sm:px-6 lg:max-w-6xl lg:px-8 pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16">
              <header className="mb-6 sm:mb-8">
                <h1 className="text-5xl sm:text-6xl">Your cards</h1>
                <p className="mt-3 text-lg sm:text-xl">
                  A story and a voice make a card. The card&apos;s color is its language.
                </p>
              </header>

              {/* Saved narrations, newest first */}
              <section aria-label="Your cards" className="mb-12 sm:mb-16">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:gap-5">
                  {cards.map((card) => {
                    const story = stories.find((item) => item.id === card.storyId)
                    const voice = voices.find((item) => item.id === card.voiceId)
                    if (!story || !voice) return null
                    return (
                      <li key={`${card.storyId}-${card.voiceId}-${card.language}`} className="flex">
                        <StoryVoiceCard story={story} voice={voice} language={card.language} className="w-full" />
                      </li>
                    )
                  })}
                  <li className="flex">
                    <Link
                      href="/stories"
                      className="flex min-h-40 w-full flex-col items-center justify-center gap-3 rounded-[1.25rem] border-[2.5px] border-dashed border-foreground text-lg font-bold hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none sm:rounded-[1.625rem] sm:text-xl"
                    >
                      <PixelIcon name="plus" size={32} />
                      New card
                    </Link>
                  </li>
                </ul>
              </section>

              {/* The two things a card is made from */}
              <div className="mb-14 grid gap-10 sm:mb-20 lg:grid-cols-[3fr_5fr] lg:gap-12">
                <section aria-labelledby="pick-story-heading">
                  <h2 id="pick-story-heading" className="mb-4 text-2xl sm:text-3xl">Pick a story</h2>
                  <ul className="grid grid-cols-3 gap-3 sm:gap-4">
                    {stories.map((story) => (
                      <li key={story.id}>
                        <Link
                          href={`/stories?story=${story.id}`}
                          className="group block rounded-2xl text-center text-sm leading-tight font-bold focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <span className="squircle relative mb-2.5 block outline-4 outline-offset-[3px] outline-transparent group-hover:outline-action">
                            <Image src={story.thumbnail} alt="" fill className="object-cover" sizes="(max-width: 1024px) 30vw, 140px" />
                          </span>
                          {story.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
                <section aria-labelledby="pick-voice-heading">
                  <h2 id="pick-voice-heading" className="mb-4 text-2xl sm:text-3xl">Pick a voice</h2>
                  <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4">
                    {voices.filter((voice) => "avatar" in voice).map((voice) => (
                      <li key={voice.id}>
                        <Link
                          href="/voices"
                          className="group block rounded-2xl text-center text-sm leading-tight font-bold focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <span className="squircle relative mb-2.5 block outline-4 outline-offset-[3px] outline-transparent group-hover:outline-action">
                            <Image src={(voice as { avatar: string }).avatar} alt="" fill className="object-cover" sizes="(max-width: 640px) 30vw, 110px" />
                          </span>
                          {voice.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              {/* Progress: stats and quests */}
              <section aria-labelledby="progress-heading">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="eyebrow mb-2">Your progress</p>
                    <h2 id="progress-heading" className="text-3xl">Quests</h2>
                    <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                      Quests complete on their own as you listen and try voices. Each one adds credits for narration.
                    </p>
                  </div>
                  <Button variant="ghost" className="w-fit gap-2 text-muted-foreground" onClick={() => setFeedbackModalOpen(true)}>
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Share feedback
                  </Button>
                </div>

                <dl className="mb-6 grid grid-cols-3 divide-x rounded-2xl border bg-card">
                  {[
                    { label: "Stories", value: storiesCount },
                    { label: "Voices", value: voicesCount },
                    { label: "Credits", value: creditsRemaining },
                  ].map((stat) => (
                    <div key={stat.label} className="px-4 py-4 sm:px-6">
                      <dt className="text-xs text-muted-foreground sm:text-sm">{stat.label}</dt>
                      <dd className="mt-1 font-serif text-2xl sm:text-3xl">
                        {isDemoMode() ? stat.value : <AnimatedCounter value={stat.value} />}
                      </dd>
                    </div>
                  ))}
                </dl>

                <DashboardQuests />
              </section>
            </div>
          </DashboardContentWrapper>
        </main>
        <DashboardTutorial />
        <FeedbackModal
          open={feedbackModalOpen}
          onOpenChange={setFeedbackModalOpen}
        />
      </div>
    </div>
  )
}
