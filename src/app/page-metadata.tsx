export function HomePageStructuredData() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "")

  if (!siteUrl) return null

  const webApplicationSchema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Fable Together",
    url: siteUrl,
    applicationCategory: "EntertainmentApplication",
    operatingSystem: "Web Browser",
    description:
      "A family storytelling app with personalized stories, narration voices, and translations.",
    featureList: [
      "Story discovery",
      "Selectable narration voices",
      "Recorded narration in five languages",
      "Stored story translations",
      "Local demo progress",
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(webApplicationSchema) }}
    />
  )
}
