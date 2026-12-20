// The five story languages, in the order they are offered, with the name each is shown by.
export const STORY_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "zh", name: "Chinese", nativeName: "中文" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
] as const

export type StoryLanguageCode = (typeof STORY_LANGUAGES)[number]["code"]

export function storyLanguage(code: string) {
  return STORY_LANGUAGES.find((language) => language.code === code) ?? STORY_LANGUAGES[0]
}

/** Class that sets the --lang color for everything inside the element. */
export function languageClass(code: string) {
  return `lang-${storyLanguage(code).code}`
}
