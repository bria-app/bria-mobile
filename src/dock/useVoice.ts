import { useCallback, useEffect, useRef } from "react";
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { useSharedValue, withTiming } from "react-native-reanimated";

/** Below this (dB) it is the noise of the shop. */
const QUIET = -48;
const LOUD = -8;

export type Heard = { uri: string; seconds: number } | "denied" | "short" | "failed";

/** Records while she holds bria down, and says how loud she is so the breeze follows her voice. */
export function useVoice() {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const level = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Grows with each press: an answer that arrives late belongs to an older one. */
  const turn = useRef(0);
  const started = useRef(0);

  const rest = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    level.set(withTiming(0, { duration: 180 }));
  }, [level]);

  useEffect(() => rest, [rest]);

  /** False when the phone does not let bria listen. */
  const start = useCallback(async (): Promise<boolean> => {
    const mine = ++turn.current;
    started.current = 0;
    const { granted } = await AudioModule.requestRecordingPermissionsAsync();
    if (!granted || mine !== turn.current) return granted;
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    if (mine !== turn.current) return true; // she let go while the microphone was opening
    recorder.record();
    started.current = Date.now();
    timer.current = setInterval(() => {
      const db = recorder.getStatus().metering ?? QUIET;
      level.set(withTiming(Math.min(1, Math.max(0, (db - QUIET) / (LOUD - QUIET))), { duration: 90 }));
    }, 70);
    return true;
  }, [level, recorder]);

  const stop = useCallback(async (): Promise<Heard> => {
    turn.current++;
    rest();
    const seconds = started.current ? (Date.now() - started.current) / 1000 : 0;
    if (!started.current) return "short";
    started.current = 0;
    try {
      await recorder.stop();
    } catch {
      return "failed";
    }
    if (seconds < 0.5) return "short";
    return recorder.uri ? { uri: recorder.uri, seconds } : "failed";
  }, [recorder, rest]);

  return { level, start, stop };
}
