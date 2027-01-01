import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Speech to text with the browser's own recogniser (Web Speech API).
 * Works in Chrome (Android, Windows, Mac) and Edge; needs the internet. Safari on iPhone
 * supports it only partly, and Firefox not at all: check `supported` before showing the button.
 *
 * Each finished phrase is passed to `onText`; `interim` holds the words still being heard.
 */

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionClass = new () => Recognition;

const Impl = (): RecognitionClass | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as Window & { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const SPEECH_LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "gu-IN", label: "ગુજરાતી" },
  { code: "hi-IN", label: "हिन्दी" },
] as const;

const PROBLEMS: Record<string, string> = {
  "not-allowed": "Allow the microphone for this website to speak the notes.",
  "service-not-allowed": "Allow the microphone for this website to speak the notes.",
  "audio-capture": "No microphone was found.",
  network: "Speech to text needs the internet. Check the connection.",
  "language-not-supported": "This language is not supported by this browser.",
};

export function useSpeech(onText: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [problem, setProblem] = useState("");
  const rec = useRef<Recognition | null>(null);
  const push = useRef(onText);
  push.current = onText;

  const stop = useCallback(() => rec.current?.stop(), []);

  const start = useCallback((lang: string) => {
    const R = Impl();
    if (!R) return setProblem("Speech to text works in Chrome. Type the notes instead.");
    rec.current?.abort();
    const r = new R();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let heard = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) push.current(res[0].transcript.trim());
        else heard += res[0].transcript;
      }
      setInterim(heard);
    };
    r.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") setProblem(PROBLEMS[e.error] ?? "Speech to text stopped. Try again.");
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
      if (rec.current === r) rec.current = null;
    };
    setProblem("");
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setProblem("Speech to text could not start. Try again.");
    }
  }, []);

  // Stop listening when the page closes.
  useEffect(() => () => rec.current?.abort(), []);

  return { supported: !!Impl(), listening, interim, problem, start, stop };
}
