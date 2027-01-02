import type { Criterion } from "./scope"

// Only transform a single, cited capability. Keep qualifiers in the result.
export function suggestCheck(quote: string): Criterion | undefined {
  const phrase = quote
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\.$/, "")
    .replace(
      /^(?:we (?:need|want)(?: to)?|please|support|allow (?:users|customers) to|(?:users|customers|visitors) (?:can|should be able to|must)) /i,
      ""
    )
  if (
    !/^[\p{L}\d][\p{L}\d -]*$/u.test(phrase) ||
    /\b(?:not|no|never|or|if|unless|except|but|maybe|might|could|possibly|later|tbd|something|anything|stuff|etc|it|this|that|them)\b/i.test(
      phrase
    )
  )
    return

  const action = phrase[0].toUpperCase() + phrase.slice(1) + "."
  const restricted =
    /^(place orders?|order|book|register|purchase|check out|subscribe|apply|submit)\b(.*?) without (.+)$/i.exec(
      phrase
    )
  if (restricted)
    return {
      action:
        "In a test run, " +
        restricted[1].toLowerCase() +
        restricted[2] +
        " without " +
        restricted[3] +
        ".",
      pass: "The process completes without " + restricted[3] + ".",
    }
  if (/\bwithout\b/i.test(phrase)) return
  const [, verb, object] = /^(\w+) (.+)$/.exec(phrase) ?? []
  if (object) {
    switch (verb.toLowerCase()) {
      case "browse":
      case "view":
      case "list":
      case "show":
        if (/^and\b/i.test(object)) return
        return {
          action: "Open the view for " + object + ".",
          pass: "The view displays " + object + ".",
        }
      case "select":
      case "choose":
        return {
          action,
          pass: "The selection reflects the chosen " + object + ".",
        }
      case "add": {
        const destination = object.replace(/ to their /i, " to your ")
        const match = /^(.+?) to (.+)$/i.exec(destination)
        if (match)
          return {
            action: "Add " + destination + ".",
            pass: "You can see " + match[1] + " in " + match[2] + ".",
          }
        return
      }
      case "launch":
      case "publish":
        if (
          /\b(?:store|site|website|blog|portal|page|catalogue|report|article)$/i.test(
            object
          )
        )
          return {
            action: "Open the published version.",
            pass: "You can access " + object + ".",
          }
        return
      case "place":
        if (!/\b(?:orders?|bids?|requests?|reservations?)$/i.test(object))
          return
        return {
          action: "In a test run, place " + object + ".",
          pass: "The system accepts the submission.",
        }
      case "submit":
        return {
          action: "In a test run, " + verb.toLowerCase() + " " + object + ".",
          pass: "The submission succeeds for " + object + ".",
        }
      case "download":
      case "export":
        return { action, pass: "The output contains " + object + "." }
      case "design":
      case "create":
      case "deliver":
      case "produce":
      case "build":
        if (
          /\b(?:logos?|posters?|brochures?|reports?|illustrations?|layouts?|guides?|flyers?|templates?|presentations?|slides?|charts?|drawings?|plans?|videos?|recordings?|animations?|websites?|pages?|dashboards?|forms?|mockups?|catalogues?|manuals?)$/i.test(
            object
          )
        )
          return {
            action: "Open the delivered materials.",
            pass: "The delivery includes " + object + ".",
          }
        return
    }
  }
  if (
    /^(?:delivery|order|shipment|progress|task|time|expense|inventory|attendance|application|issue|project) tracking$/i.test(
      phrase
    )
  )
    return {
      action: "Open " + phrase + " for a test case.",
      pass: "Tracking information is visible for that case.",
    }
  if (
    /^(?:(?:online|guest|event|class|appointment|ticket|room|course|test|digital) )?(?:payments?|bookings?|reservations?|checkout|registrations?|purchases?|donations?|subscriptions?)$/i.test(
      phrase
    )
  ) {
    const activity = phrase
      .toLowerCase()
      .replace(/s$/, "")
      .replace(/^guest (.+)$/, "$1 as a guest")
    return {
      action: "Attempt a test " + activity + ".",
      pass: "The " + activity + " completes successfully.",
    }
  }
  if (
    /^[\p{Lu}][\p{L}\d-]+ payments?$/u.test(phrase) &&
    !/^(?:cancel|refund|block|failed?|declined?|rejected?|stop|disable|remove|avoid|prevent|exclude|pending|disputed|reverse|track|manage|view|process) /i.test(
      phrase
    )
  ) {
    const payment = phrase.replace(/s$/, "")
    return {
      action: "Attempt a test " + payment + ".",
      pass: "The " + payment + " completes successfully.",
    }
  }
}
