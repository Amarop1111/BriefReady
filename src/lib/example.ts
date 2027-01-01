import type { Item, Criterion } from "./scope"

export const example = "We need a restaurant website with booking by Friday."
function cited(
  id: string,
  text: string,
  note: string,
  status: "confirmed" | "unclear",
  quote: string,
  question = ""
): Item {
  const tests: Record<string, Criterion[]> = {
    "1": [
      {
        action: "Open the published website.",
        pass: "The restaurant’s website loads.",
      },
    ],
    "2": [
      {
        action: "Follow the booking option on the site.",
        pass: "A visitor can start a reservation.",
      },
    ],
  }
  const start = example.indexOf(quote)
  return {
    criteria: tests[id],
    id,
    text,
    note,
    status,
    evidence: [
      { sourceId: "request", quote, start, end: start + quote.length },
    ],
    question,
  }
}
export const sample: Item[] = [
  cited(
    "1",
    "Restaurant website",
    "Build a website for the restaurant.",
    "confirmed",
    "restaurant website"
  ),
  cited(
    "2",
    "Booking functionality",
    "Visitors need a way to make a booking.",
    "confirmed",
    "booking"
  ),
  cited(
    "3",
    "Booking method",
    "The reservation process is unspecified.",
    "unclear",
    "booking",
    "Should staff call customers to confirm a booking, or should the website reserve a table instantly?"
  ),
  {
    ...cited(
      "4",
      "Delivery deadline",
      "The client named a day, without a date.",
      "unclear",
      "by Friday",
      "What is the exact launch date?"
    ),
    kind: "constraint",
  },
  {
    id: "5",
    text: "Live table availability",
    note: "No availability display is specified.",
    status: "missing",
    evidence: [],
    question: "Should customers see live table availability?",
  },
  {
    id: "6",
    text: "Reservation form fields",
    note: "No required customer details specified.",
    status: "missing",
    evidence: [],
    question: "",
  },
  {
    id: "7",
    text: "Pages and content",
    note: "The page list and content are unspecified.",
    status: "missing",
    evidence: [],
    question: "",
  },
]
export const sampleReply =
  "Staff will call to confirm. No live availability. Launch on 8 January 2027."
export const decisions: Record<
  string,
  { quote: string; proposal: string; criteria: Criterion[] }
> = {
  "3": {
    quote: "Staff will call to confirm.",
    proposal: "Customers request a booking. Staff call to confirm it.",
    criteria: [
      {
        action: "Submit a reservation request.",
        pass: "Restaurant staff receive the request.",
      },
      {
        action: "Read the booking message.",
        pass: "Customers are told that staff will call to confirm.",
      },
      {
        action: "Check the result of submitting a request.",
        pass: "No instant reservation confirmation appears.",
      },
    ],
  },
  "5": {
    quote: "No live availability.",
    proposal: "Do not display live table availability.",
    criteria: [
      {
        action: "Check the booking flow.",
        pass: "Live table availability is not displayed.",
      },
    ],
  },
  "4": {
    quote: "Launch on 8 January 2027.",
    proposal: "Launch on 8 January 2027.",
    criteria: [
      {
        action: "Check the public website on 8 January 2027.",
        pass: "The website is live on the agreed launch date.",
      },
    ],
  },
}
