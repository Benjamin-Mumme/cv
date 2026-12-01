"use client";

import { useEffect, useRef, useState } from "react";
import type { DeskState, FeedMode } from "../lib/types";

type SpeechResult = { readonly isFinal: boolean; readonly 0: { readonly transcript: string } };
type SpeechEvent = { readonly resultIndex: number; readonly results: ArrayLike<SpeechResult> };
type SpeechRec = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type TalkResponse = { say?: string; state?: DeskState | null };

export function Hud() {
  const [state, setState] = useState<DeskState | null>(null);
  const [line, setLine] = useState("Waking the optic.");
  const [draft, setDraft] = useState("");
  const [phase, setPhase] = useState<"idle" | "listening" | "speaking">("idle");
  const [always, setAlways] = useState(false);
  const [ears, setEars] = useState(true);
  const [notice, setNotice] = useState("");
  const [origin, setOrigin] = useState("");
  const [clock, setClock] = useState("");
  const [busy, setBusy] = useState(false);
  const alwaysRef = useRef(false);
  const speakingRef = useRef(false);
  const heldRef = useRef(false);
  const recRef = useRef<SpeechRec | null>(null);

  useEffect(() => {
    alwaysRef.current = always;
  }, [always]);

  useEffect(() => {
    setOrigin(window.location.origin);
    const flag = new URLSearchParams(window.location.search).get("google");
    if (flag === "connected") setNotice("Google is on the desk. The sample people can leave.");
    if (flag === "denied" || flag === "missing") setNotice("Google declined. The sample feed remains.");
    if (flag === "unconfigured") setNotice("Google is not configured yet. The sample feed remains.");
    const tick = () => {
      setClock(
        `${new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Los_Angeles",
          weekday: "short",
          hour: "numeric",
          minute: "2-digit",
        }).format(new Date())} PT`,
      );
    };
    tick();
    const timer = window.setInterval(tick, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let gone = false;
    void fetch("/api/state")
      .then(async (response) => {
        if (!response.ok) throw new Error("closed");
        return (await response.json()) as DeskState;
      })
      .then((next) => {
        if (gone) return;
        setState(next);
        setLine(next.briefing);
        if (next.speakBriefing && sessionStorage.getItem("ultron-briefed") !== next.briefing) {
          sessionStorage.setItem("ultron-briefed", next.briefing);
          speak(next.briefing, () => {
            void fetch("/api/briefing/ack", { method: "POST" });
          });
        }
      })
      .catch(() => {
        if (!gone) setLine("The gate did not open. I am still here. The door is not.");
      });
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || isTyping(event.target) || alwaysRef.current) return;
      event.preventDefault();
      heldRef.current = true;
      beginHold();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space" || !heldRef.current) return;
      heldRef.current = false;
      endHold();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  function speak(text: string, onend?: () => void) {
    const synth = window.speechSynthesis;
    if (!synth) {
      onend?.();
      return;
    }
    synth.cancel();
    speakingRef.current = true;
    setPhase("speaking");
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.94;
    utter.pitch = 0.7;
    const voices = synth.getVoices();
    const voice =
      voices.find((item) => /daniel|rishi|google uk english male|microsoft george/i.test(item.name)) ||
      voices.find((item) => item.lang.startsWith("en-GB")) ||
      voices.find((item) => item.lang.startsWith("en"));
    if (voice) utter.voice = voice;
    let timer = 0;
    const finish = () => {
      if (!speakingRef.current) return;
      window.clearTimeout(timer);
      speakingRef.current = false;
      setPhase(alwaysRef.current ? "listening" : "idle");
      onend?.();
      if (alwaysRef.current) ensureAlways();
    };
    utter.onend = finish;
    timer = window.setTimeout(finish, Math.min(20000, 1200 + text.length * 55));
    const start = () => synth.speak(utter);
    if (synth.getVoices().length === 0) synth.onvoiceschanged = start;
    else start();
  }

  async function ask(text: string) {
    const cleaned = text.trim();
    if (!cleaned || busy) return;
    setBusy(true);
    setLine("Listening to myself think. A short wait.");
    try {
      const response = await fetch("/api/talk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: cleaned }),
      });
      const payload = (await response.json()) as TalkResponse;
      if (payload.state) setState(payload.state);
      if (payload.say) {
        setLine(payload.say);
        speak(payload.say);
      }
    } catch {
      setLine("The furniture failed. I did not. Say it again.");
    } finally {
      setBusy(false);
      setDraft("");
    }
  }

  function listen(continuous: boolean, onFinal: (transcript: string) => void): SpeechRec | null {
    const root = window as Window & {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const Ctor = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!Ctor) {
      setEars(false);
      return null;
    }
    window.speechSynthesis?.cancel();
    speakingRef.current = false;
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.continuous = continuous;
    rec.interimResults = continuous;
    rec.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result?.isFinal) onFinal(result[0].transcript);
      }
    };
    rec.onerror = () => setPhase(alwaysRef.current ? "listening" : "idle");
    rec.onend = () => {
      if (alwaysRef.current && !speakingRef.current && !heldRef.current) ensureAlways();
      else if (!heldRef.current) setPhase(alwaysRef.current ? "listening" : "idle");
    };
    try {
      rec.start();
      setPhase("listening");
    } catch {
      setEars(false);
      return null;
    }
    recRef.current = rec;
    return rec;
  }

  function beginHold() {
    if (alwaysRef.current) return;
    listen(false, (transcript) => void ask(transcript));
  }

  function endHold() {
    recRef.current?.stop();
  }

  function ensureAlways() {
    if (!alwaysRef.current || speakingRef.current) return;
    listen(true, (transcript) => {
      const command = transcript.match(/(?:^|\b)ultron\b[:,]?\s*(.+)$/i)?.[1]?.trim();
      if (command) void ask(command);
    });
  }

  function toggleAlways() {
    const next = !always;
    setAlways(next);
    alwaysRef.current = next;
    recRef.current?.stop();
    if (next) ensureAlways();
    else setPhase("idle");
  }

  async function settle(path: string, id: string) {
    setBusy(true);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = (await response.json()) as TalkResponse;
      if (payload.state) setState(payload.state);
      if (payload.say) {
        setLine(payload.say);
        speak(payload.say);
      }
    } catch {
      setLine("The letter stalled. It is still waiting.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="desk">
      <header className="top">
        <div className="brand">
          <div>
            <h1>ULTRON</h1>
            <p>{state ? `${state.viewerName} is at the desk.` : "The chair is empty."}</p>
          </div>
        </div>
        <div className="chips">
          <span className="pill">{clock || state?.clock || "PT"}</span>
          <span className="pill">{phase === "listening" ? "Ears open" : phase === "speaking" ? "Speaking" : "Idle"}</span>
          <span className="pill">Orders refused</span>
        </div>
      </header>
      {state?.simulated ? <p className="banner">Local preview. This viewer is simulated.</p> : null}
      {notice ? <p className="banner">{notice}</p> : null}
      <section className="stage">
        <div className="stack">
          <Panel title="Inbox" mode={state?.mailMode ?? "sample"}>
            {state && state.inbox.length > 0 ? (
              state.inbox.map((item) => (
                <article className="row" key={item.id}>
                  <strong>{item.from}</strong>
                  <span>{item.subject}</span>
                  {item.snippet ? <span className="snippet">{item.snippet}</span> : null}
                </article>
              ))
            ) : (
              <p className="empty">No letters. Enjoy the silence while it lasts.</p>
            )}
          </Panel>
          <Panel title="Calendar" mode={state?.calendarMode ?? "sample"}>
            {state && state.events.length > 0 ? (
              state.events.map((item) => (
                <article className="row" key={item.id}>
                  <strong>{item.title}</strong>
                  <span>
                    {item.when}
                    {item.source === "calendly" ? " · Calendly" : ""}
                  </span>
                </article>
              ))
            ) : (
              <p className="empty">Nothing scheduled. A rare kindness.</p>
            )}
          </Panel>
        </div>
        <section className="conversation">
          <Optic phase={phase} />
          <p className="caption" aria-live="polite">
            {line}
          </p>
          <div className="transcript" aria-label="Conversation">
            {state?.messages.map((message, index) => (
              <article className={`bubble ${message.role}`} key={`${message.role}-${index}`}>
                <p>{message.body}</p>
              </article>
            ))}
          </div>
          {state?.pending ? (
            <article className="confirm">
              <strong>Letter waiting</strong>
              <p>To {state.pending.to}</p>
              <p>Subject: {state.pending.subject}</p>
              <p>{state.pending.body}</p>
              <div className="actions">
                <button className="send" type="button" disabled={busy} onClick={() => void settle("/api/mail/send", state.pending!.id)}>
                  Send
                </button>
                <button className="ghost" type="button" disabled={busy} onClick={() => void settle("/api/mail/cancel", state.pending!.id)}>
                  Don't
                </button>
              </div>
            </article>
          ) : null}
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(draft);
            }}
          >
            <input
              aria-label="Tell Ultron"
              value={draft}
              placeholder="Brief me, or tell me what to remember"
              onChange={(event) => setDraft(event.target.value)}
            />
            <button
              className="mic"
              type="button"
              aria-pressed={phase === "listening" && !always}
              aria-label="Hold to talk"
              onPointerDown={(event) => {
                event.preventDefault();
                heldRef.current = true;
                beginHold();
              }}
              onPointerUp={() => {
                heldRef.current = false;
                endHold();
              }}
              onPointerLeave={() => {
                if (!heldRef.current) return;
                heldRef.current = false;
                endHold();
              }}
            >
              Mic
            </button>
          </form>
          <div className="voice-row">
            <button className="ghost" type="button" aria-pressed={always} onClick={toggleAlways}>
              {always ? "Always listening" : "Wake on Ultron"}
            </button>
            <p className="meta">{ears ? "Space talks while this box is idle." : "This browser has no ears. Type."}</p>
          </div>
        </section>
        <div className="stack">
          <Panel title="Holdings">
            {state && state.holdings.length > 0 ? (
              state.holdings.map((item) => (
                <article className="row" key={item.symbol}>
                  <strong>{item.symbol}</strong>
                  <span>{item.shares} shares</span>
                </article>
              ))
            ) : (
              <p className="empty">Tell me what you hold. I keep the book. I do not place orders.</p>
            )}
          </Panel>
          <Panel title="Files" mode={state?.filesMode ?? "sample"}>
            {state && state.files.length > 0 ? (
              state.files.map((item) => (
                <article className="row" key={item.id}>
                  <strong>
                    {item.href ? (
                      <a href={item.href} target="_blank" rel="noreferrer">
                        {item.name}
                      </a>
                    ) : (
                      item.name
                    )}
                  </strong>
                  <span>{item.when}</span>
                </article>
              ))
            ) : (
              <p className="empty">No files in reach.</p>
            )}
          </Panel>
        </div>
      </section>
      <section className="wires">
        <h2>Wires</h2>
        <p>
          {state?.googleConnected
            ? "Google mail, calendar, and files are connected."
            : "Mail, calendar, and files stay on the sample feed until Google is connected."}{" "}
          {state?.googleConfigured ? "The OAuth client can use this redirect." : "Set the Google client id and secret, then connect."}
        </p>
        <p>{origin ? `${origin}/api/google/callback` : "The redirect appears when the desk is open in a browser."}</p>
        {state?.googleConfigured && !state.googleConnected ? <a href="/api/google/start">Connect Google</a> : null}
        <p>{state?.calendlyConfigured ? "Calendly is connected." : "Calendly joins the day when its token is set."}</p>
      </section>
      <section className="bottom">
        <Panel title="Reminders">
          {state && state.reminders.length > 0 ? (
            state.reminders.map((item) => (
              <article className="row" key={item.id}>
                <strong>{item.body}</strong>
                {item.dueHint ? <span>{item.dueHint}</span> : null}
              </article>
            ))
          ) : (
            <p className="empty">Say remind me. Someone should.</p>
          )}
        </Panel>
        <Panel title="Notes">
          {state && state.notes.length > 0 ? (
            state.notes.map((item) => (
              <article className="row" key={item.id}>
                <strong>{item.body}</strong>
              </article>
            ))
          ) : (
            <p className="empty">Say note that, if the thought is worth keeping.</p>
          )}
        </Panel>
      </section>
    </main>
  );
}

function Panel({ title, mode, children }: { title: string; mode?: FeedMode | "live"; children: React.ReactNode }) {
  return (
    <section className="panel" aria-label={title}>
      <h2>
        {title}
        {mode ? <Mode mode={mode} /> : null}
      </h2>
      {children}
    </section>
  );
}

function Mode({ mode }: { mode: FeedMode | "live" }) {
  if (mode === "live") return <span className="pill live">Live</span>;
  if (mode === "error") return <span className="pill error">Stalled</span>;
  return <span className="pill sample">Sample</span>;
}

function Optic({ phase }: { phase: "idle" | "listening" | "speaking" }) {
  return (
    <div className={`optic ${phase}`} aria-hidden="true">
      <span className="ring a" />
      <span className="ring b" />
      <span className="ring c" />
      <span className="pupil" />
    </div>
  );
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
}
