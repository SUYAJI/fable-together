/**
 * Application Header Component
 * 
 * Top bar for every signed-in page:
 * - Wordmark and page links (a menu button replaces the links on narrower screens)
 * - Global search functionality
 * - User profile avatar
 * - Credits display
 * - Notifications dropdown
 * - Theme toggle
 * - Sign out button
 * 
 * Fully responsive with mobile-first design.
 */

"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { SignOutButton } from "@/components/auth/sign-out-button"
import { usePathname } from "next/navigation"
import { MobileSidebarTrigger, navigation } from "@/components/app-sidebar"
import { FableMark } from "@/components/fable-mark"
import { PixelIcon } from "@/components/pixel-icon"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ThemeToggle } from "@/components/theme-toggle"
import { SearchAutocomplete } from "@/components/search-autocomplete"
import { CreditsDisplay } from "@/components/credits-display"
import { NotificationsDropdown } from "@/components/notifications-dropdown"
import { getClientServices } from "@/lib/services/client"

interface UserProfile {
  id: string
  display_name: string
  avatar_url?: string
}

interface AppHeaderProps {
  user?: UserProfile | null
}

/**
 * Extracts initials from a user's name for avatar display
 * 
 * @param name - User's display name
 * @returns Initials string (2 characters) or empty string if invalid
 */
const getInitials = (name: string | null | undefined) => {
  // Don't show default 'U' - only show initials when we have a valid name
  if (!name || name === 'User') {
    return ''
  }
  
  const parts = name.trim().split(' ')
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return name.substring(0, 2).toUpperCase()
}

/**
 * Main application header component
 * 
 * Displays navigation, search, user profile, and action buttons.
 * Automatically fetches user data if not provided as prop.
 * 
 * @param propUser - Optional user profile data (if not provided, fetches from Supabase)
 */
export function AppHeader({ user: propUser }: AppHeaderProps) {
  const pathname = usePathname()
  const [user, setUser] = useState<UserProfile | null>(propUser || null)

  // Fetch user data if not provided as prop
  useEffect(() => {
    if (propUser) {
      setUser(propUser)
      return
    }

    const fetchUser = async () => {
      try {
        const services = getClientServices()
        const authUser = await services.auth.getCurrentUser()
        
        if (authUser) {
          const profile = await services.profiles.getProfile(authUser.id)

          if (profile) {
            setUser({
              id: profile.id,
              display_name: profile.display_name || authUser.email?.split('@')[0] || 'User',
              avatar_url: profile.avatar_url || undefined,
            })
          } else {
            // Fallback to auth user data
            setUser({
              id: authUser.id,
              display_name: authUser.email?.split('@')[0] || 'User',
              avatar_url: undefined,
            })
          }
        }
      } catch (error) {
        console.error("Error fetching user:", error)
      }
    }

    fetchUser()
  }, [propUser])
  return (
    <header 
      className="app-header sticky top-0 z-10 flex h-[4.5rem] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-10"
      role="banner"
      aria-label="Main navigation"
    >
      <MobileSidebarTrigger />

      <Link
        href="/dashboard"
        aria-label="Fable Together, home"
        className="rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <FableMark className="hidden sm:inline-flex" />
        <FableMark compact className="sm:hidden" />
      </Link>

      <nav className="ml-4 hidden items-center gap-1 xl:flex" aria-label="Pages">
        {navigation.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
            className={cn(
              "pill h-9 font-bold text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              pathname === item.href ? "bg-primary text-primary-foreground" : "hover:bg-accent",
            )}
          >
            {item.name}
          </Link>
        ))}
      </nav>

      <div className="flex min-w-0 flex-1 items-center justify-end" role="search" aria-label="Search stories, voices, and projects">
        <div className="w-full max-w-xs min-w-0 sm:min-w-36">
          <SearchAutocomplete />
        </div>
      </div>

      {/* Actions */}
      <nav className="flex flex-shrink-0 items-center gap-1 sm:gap-2 lg:gap-3" aria-label="User actions">
        {/* Credits Display - Always visible, icon-only on very small screens */}
        <div className="flex items-center">
          <CreditsDisplay />
        </div>
        
        {/* Notifications Dropdown */}
        <NotificationsDropdown />
        <div className="hidden sm:block">
          <ThemeToggle />
        </div>
        {user?.display_name && (
          <Link 
            href="/profile" 
            aria-label={`View profile for ${user.display_name}`}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-full"
          >
            <Avatar className="avatar-ring h-9 w-9 cursor-pointer bg-primary transition-all">
              <AvatarImage src={user.avatar_url} alt={`${user.display_name} profile picture`} />
              <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-sm" aria-hidden="true">
                {getInitials(user.display_name)}
              </AvatarFallback>
            </Avatar>
          </Link>
        )}
        <div className="hidden 2xl:block">
          <SignOutButton />
        </div>
        <Button asChild variant="action" className="h-10 gap-2 px-4 text-base font-bold sm:px-5">
          <Link href="/stories">
            <PixelIcon name="plus" />
            <span className="hidden sm:inline">Make a card</span>
            <span className="sr-only sm:hidden">Make a card</span>
          </Link>
        </Button>
      </nav>
    </header>
  )
}
