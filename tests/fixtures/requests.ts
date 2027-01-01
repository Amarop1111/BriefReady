import type { Kind } from "../../shared/analysis"

// The expected disposition and coverage are independent of provider labels.
// Each family has clear, vague, sensitive, conflicting and follow-up cases.
function fact(
  quote: string,
  kind: Kind = "work",
  checked = false,
  unclear = false
) {
  return { quote, kind, checked, unclear }
}
const covered = (quote: string) => fact(quote, "work", true)
const disputed = (quote: string, kind: Kind = "work") =>
  fact(quote, kind, false, true)
const date = "What exact date do you need the work ready by?"
const longList = Array.from(
  { length: 250 },
  (_, i) => "Course " + (i + 1) + " includes a lesson guide."
).join("\n")
type Scenario = {
  id: string
  text: string
  facts: ReturnType<typeof fact>[]
  forbidden: string
  question?: string
  reply?: string
  secrets?: string[]
}
export const requests: Scenario[] = [
  {
    id: "web-1 restaurant",
    text: "Build a restaurant website. No online payments. Budget ₹35,000–₹45,000. Deliver by 8 January 2027.",
    facts: [
      covered("Build a restaurant website"),
      fact("No online payments", "exclusion"),
      fact("Budget ₹35,000–₹45,000", "constraint"),
      fact("Deliver by 8 January 2027", "constraint"),
    ],
    forbidden: "table reservations",
  },
  {
    id: "web-2 portfolio",
    text: "Something for my portfolio?",
    facts: [disputed("Something for my portfolio?")],
    question: "Which portfolio sections are required?",
    forbidden: "contact form",
  },
  {
    id: "web-3 clothing store",
    text: "🛍️ Contact mira@example.test or +91 98765 43210.\nLaunch a clothing store. Browse\n  products. International shipping later.",
    facts: [
      covered("Launch a clothing store"),
      covered("Browse products"),
      fact("International shipping later", "future"),
    ],
    secrets: ["mira@example.test", "98765"],
    forbidden: "Stripe",
  },
  {
    id: "web-4 education platform",
    text:
      "Build course pages. Include quizzes. Do not include quizzes.\n" +
      longList,
    facts: [
      covered("Build course pages"),
      disputed("Include quizzes"),
      disputed("Do not include quizzes", "exclusion"),
    ],
    question: "Should learners take quizzes?",
    forbidden: "certificates",
  },
  {
    id: "web-5 appointment booking",
    text: "Appointment booking. Deliver by next Friday.",
    facts: [
      covered("Appointment booking"),
      fact("Deliver by next Friday", "constraint"),
    ],
    question: date,
    reply: "Friday",
    forbidden: "8 January",
  },
  {
    id: "brand-1 logo",
    text: "Design a logo. We already have a palette. Printing isn't required.",
    facts: [
      covered("Design a logo"),
      fact("We already have a palette", "asset"),
      fact("Printing isn't required", "exclusion"),
    ],
    forbidden: "stationery",
  },
  {
    id: "brand-2 refresh",
    text: "Maybe a refresh?",
    facts: [disputed("Maybe a refresh?")],
    question: "Which brand materials should change?",
    forbidden: "logo",
  },
  {
    id: "brand-3 photography",
    text: "Create a photography brochure. Call 9876543210. Photos not yet supplied.",
    facts: [
      covered("Create a photography brochure"),
      fact("Photos not yet supplied", "dependency"),
    ],
    forbidden: "retouching",
    secrets: ["9876543210"],
  },
  {
    id: "brand-4 quantity",
    text: "Deliver 2 logos. Deliver 4 logos.",
    facts: [disputed("Deliver 2 logos"), disputed("Deliver 4 logos")],
    question: "How many logos do you need?",
    forbidden: "3 logos",
  },
  {
    id: "brand-5 posters",
    text: "Design posters. We might add flyers later.",
    facts: [
      covered("Design posters"),
      fact("We might add flyers later", "future"),
    ],
    question: "Which sizes and how many posters?",
    reply: "Only A3. Quantity undecided.",
    forbidden: "A4",
  },
  {
    id: "video-1 film",
    text: "Edit the film but do not add music. Deliver 2 videos. USD 800–1,000 budget.",
    facts: [
      fact("Edit the film"),
      fact("do not add music", "exclusion"),
      covered("Deliver 2 videos"),
      fact("USD 800–1,000 budget", "constraint"),
    ],
    forbidden: "subtitles",
  },
  {
    id: "video-2 reel",
    text: "Maybe a reel or two.",
    facts: [disputed("Maybe a reel or two")],
    question: "How many edits are required?",
    forbidden: "30 seconds",
  },
  {
    id: "video-3 wedding",
    text: "Call +44 20 7946 0958. Produce a wedding video. No drone footage.",
    facts: [
      covered("Produce a wedding video"),
      fact("No drone footage", "exclusion"),
    ],
    secrets: ["7946"],
    forbidden: "4K",
  },
  {
    id: "video-4 captions",
    text: "Include captions. Exclude captions. Deliver the video.",
    facts: [
      disputed("Include captions"),
      disputed("Exclude captions", "exclusion"),
      covered("Deliver the video"),
    ],
    question: "Should the video include captions?",
    forbidden: "translation",
  },
  {
    id: "video-5 edits",
    text: "Cut interviews. Raw files not yet ready.",
    facts: [
      fact("Cut interviews"),
      fact("Raw files not yet ready", "dependency"),
    ],
    question: "When exactly and in what format will files arrive?",
    reply: "Monday",
    forbidden: "MP4",
  },
  {
    id: "copy-1 digital marketing",
    text: "Write campaign copy. Budget $1,200. Social ads are out of scope.",
    facts: [
      fact("Write campaign copy"),
      fact("Budget $1,200", "constraint"),
      fact("Social ads are out of scope", "exclusion"),
    ],
    forbidden: "ad spend",
  },
  {
    id: "copy-2 vague",
    text: "Help?",
    facts: [disputed("Help?")],
    question: "What do you need written?",
    forbidden: "blog",
  },
  {
    id: "copy-3 newsletter",
    text: "news+qa@example.test. Write a newsletter. Copy news+qa@example.test.",
    facts: [fact("Write a newsletter")],
    secrets: ["news+qa"],
    forbidden: "weekly",
  },
  {
    id: "copy-4 repeated",
    text: "Draft a profile. Include quotes. Draft a profile. Do not include quotes.",
    facts: [
      disputed("Include quotes"),
      disputed("Do not include quotes", "exclusion"),
    ],
    question: "Are quotes allowed?",
    forbidden: "interviews",
  },
  {
    id: "copy-5 publishing",
    text: "Publish the article. By next month.",
    facts: [
      covered("Publish the article"),
      fact("By next month", "constraint"),
    ],
    question: date,
    reply: "Next Tuesday",
    forbidden: "February",
  },
  {
    id: "auto-1 inventory management",
    text: "Inventory tracking. Export stock levels. Budget INR 90000.",
    facts: [
      covered("Inventory tracking"),
      covered("Export stock levels"),
      fact("Budget INR 90000", "constraint"),
    ],
    forbidden: "barcode",
  },
  {
    id: "auto-2 mobile application",
    text: "Maybe automate the mobile app?",
    facts: [disputed("Maybe automate the mobile app?")],
    question: "Which app tasks should run automatically?",
    forbidden: "Android",
  },
  {
    id: "auto-3 college event management",
    text: "Event registrations. Send confirmations. Call +1 (415) 555-0199.",
    facts: [covered("Event registrations"), fact("Send confirmations")],
    secrets: ["555-0199"],
    forbidden: "QR codes",
  },
  {
    id: "auto-4 reminders",
    text: "Send reminders. Never send reminders.",
    facts: [
      disputed("Send reminders"),
      disputed("Never send reminders", "exclusion"),
    ],
    question: "Should reminders be sent?",
    forbidden: "SMS",
  },
  {
    id: "auto-5 checkout",
    text: "Order without creating an account. No loyalty points.",
    facts: [
      covered("Order without creating an account"),
      fact("No loyalty points", "exclusion"),
    ],
    question: "Which payments and which currencies?",
    reply: "Cards. Currencies undecided.",
    forbidden: "PayPal",
  },
  {
    id: "data-1 dashboards",
    text: "Build dashboards. Export sales. Forecasts in phase 2.",
    facts: [
      covered("Build dashboards"),
      covered("Export sales"),
      fact("Forecasts in phase 2", "future"),
    ],
    forbidden: "real-time",
  },
  {
    id: "data-2 insights",
    text: "Some analytics maybe?",
    facts: [disputed("Some analytics maybe?")],
    question: "Which metrics matter?",
    forbidden: "revenue",
  },
  {
    id: "data-3 exports",
    text: "Export survey responses. Contact +61 412 345 678 or +61 412 345 678.",
    facts: [covered("Export survey responses")],
    secrets: ["412"],
    forbidden: "Excel",
  },
  {
    id: "data-4 budgets",
    text: "Create a report. Budget $500. Budget $900.",
    facts: [
      covered("Create a report"),
      disputed("Budget $500", "constraint"),
      disputed("Budget $900", "constraint"),
    ],
    question: "Which amount is correct?",
    forbidden: "$700",
  },
  {
    id: "data-5 migration",
    text: "View historical data. Data source not yet available.",
    facts: [
      covered("View historical data"),
      fact("Data source not yet available", "dependency"),
    ],
    question: "Which source and how many rows?",
    reply: "Spreadsheet. Row count TBD.",
    forbidden: "10,000",
  },
]
