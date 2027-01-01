import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  checksForEvidence,
  itemKind,
  kindLabels,
  matches,
  refLabel,
  type Criterion,
  type Item,
} from "@/lib/scope"
import { factKind, unsafeContext, type Kind } from "../../shared/analysis"
type Props = {
  source: string
  item?: Item
  id: string
  save: (item: Item) => void
  cancel: () => void
  remove: () => void
  full: boolean
}

export function ItemEditor({
  source,
  item,
  id,
  save,
  cancel,
  remove,
  full,
}: Props) {
  const [text, setText] = useState(item?.text ?? "")
  const [kind, setKind] = useState<Kind>(item ? itemKind(item) : "work")
  const [note, setNote] = useState(item?.note ?? "")
  const [status, setStatus] = useState<Item["status"]>(
    item?.status ?? "missing"
  )
  const [question, setQuestion] = useState(item?.question ?? "")
  const [quote, setQuote] = useState(item?.evidence[0]?.quote ?? "")
  const category = status === "missing" ? kind : factKind(quote, kind)
  const delivery = status === "confirmed" && category === "work"
  const [start, setStart] = useState(item?.evidence[0]?.start)
  const linked = item?.evidence[0]
  const answer = linked && linked.sourceId !== "request" ? linked : undefined
  const [edited, setCriteria] = useState<Criterion[]>()
  const options = matches(answer?.quote ?? source, quote)
  const evidence =
    options.length === 1 ? options[0] : options.find((e) => e.start === start)
  const incomplete =
    delivery && !answer && evidence && unsafeContext(source, quote)
  const criteria =
    edited ??
    (delivery && evidence
      ? checksForEvidence(evidence.quote, item)
      : (item?.criteria ?? []))
  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault()
        const base = {
          text: text.trim(),
          kind: category,
          criteria: delivery ? (edited ?? item?.criteria) : undefined,
          omitSuggestion:
            delivery && (edited ? !edited.length : item?.omitSuggestion),
          id,
          note: note.trim(),
          question: status === "confirmed" ? "" : question.trim(),
        }
        if (!base.text || incomplete) return
        if (status === "missing") save({ ...base, status, evidence: [] })
        else if (evidence)
          save({
            ...base,
            status,
            evidence:
              answer && item ? [answer, ...item.evidence.slice(1)] : [evidence],
          })
      }}
    >
      <strong>
        {refLabel(id)} {item ? "Edit" : "Add"} requirement
      </strong>
      <label>
        Requirement
        <input
          autoFocus
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <label>
        Details
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label>
        Type
        <select
          value={category}
          onChange={(e) => setKind(e.target.value as Kind)}
        >
          {Object.entries(kindLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {category !== "work" && (
        <p className="hint">
          {kindLabels[category]} · Shown separately from delivery commitments.
        </p>
      )}
      <label>
        Status
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as Item["status"])}
        >
          <option value="confirmed">Confirmed</option>
          <option value="unclear">Unclear</option>
          <option value="missing">Missing</option>
        </select>
      </label>
      {status !== "missing" && (
        <>
          <label>
            Exact wording from the {answer ? "answer" : "request"}
            <textarea
              required
              rows={2}
              readOnly={!!answer}
              value={quote}
              onChange={(e) => {
                setQuote(e.target.value)
                setStart(undefined)
              }}
            />
          </label>
          {options.length > 1 && (
            <label>
              Occurrence
              <select
                required
                value={start ?? ""}
                onChange={(e) => setStart(Number(e.target.value))}
              >
                <option value="">Choose occurrence</option>
                {options.map((o) => (
                  <option key={o.start} value={o.start}>
                    Character {o.start + 1} /{" "}
                    {source.slice(Math.max(0, o.start - 15), o.end + 15)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {quote && !options.length && (
            <p className="error">
              Copy the exact phrase from the client request.
            </p>
          )}
          {status === "confirmed" && (
            <p className="hint">
              Confirm only what the client explicitly said.
            </p>
          )}
          {incomplete && (
            <p className="error" role="alert">
              Include the full condition or keep conflicting wording unclear.
            </p>
          )}
        </>
      )}
      {status !== "confirmed" && (
        <label>
          Priority question {full ? "(three already selected)" : "(optional)"}
          <input
            disabled={full}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
      )}
      {delivery && (
        <fieldset className="stack">
          <legend>Delivery checks</legend>
          <span className="hint">
            Only include tests supported by this commitment.
          </span>
          {!edited && !item?.criteria?.length && !!criteria.length && (
            <span className="hint">Suggested from the client’s wording.</span>
          )}
          {criteria.map((c, n) => (
            <div key={n} className="stack">
              <label>
                Action
                <input
                  required
                  value={c.action}
                  onChange={(e) =>
                    setCriteria(
                      criteria.map((v, index) =>
                        index === n ? { ...v, action: e.target.value } : v
                      )
                    )
                  }
                />
              </label>
              <label>
                Pass condition
                <input
                  required
                  value={c.pass}
                  onChange={(e) =>
                    setCriteria(
                      criteria.map((v, index) =>
                        index === n ? { ...v, pass: e.target.value } : v
                      )
                    )
                  }
                />
              </label>
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  setCriteria(criteria.filter((_, index) => index !== n))
                }
              >
                Remove check
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => setCriteria([...criteria, { action: "", pass: "" }])}
          >
            Add delivery check
          </Button>
        </fieldset>
      )}
      <div className="actions">
        <Button
          type="submit"
          disabled={
            !text.trim() ||
            !!incomplete ||
            (status !== "missing" && !evidence) ||
            (delivery &&
              criteria.some((c) => !c.action.trim() || !c.pass.trim()))
          }
        >
          Save
        </Button>
        <Button type="button" variant="outline" onClick={cancel}>
          Cancel
        </Button>
        {item && (
          <Button
            className="ml-auto text-destructive"
            type="button"
            variant="ghost"
            onClick={remove}
          >
            Remove
          </Button>
        )}
      </div>
    </form>
  )
}
