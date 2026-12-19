/** First page of the app: the camera reads the QR code on a table. Any other QR code is refused. */
import React, { useEffect, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { CameraOff, RotateCcw } from 'lucide-react';
import { db } from '../../firebase';
import { INITIAL_TABLES } from '../../data/initialData';
import { TABLE_CODES } from '../../services/customerOrders';
import { tableCodeIn } from '../../services/customerPwa';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { ActionButton, DISPLAY_FONT, LogoBadge, Shell } from './ui';

const LOOK_EVERY_MS = 150;
/** Side of the square picture that is searched for a QR code. */
const PICTURE = 480;
const MESSAGE_MS = 3000;

const WRONG = 'This is not a Kridha table QR code.';
const NO_INTERNET = 'No internet. Please connect and try again.';

const cameraProblem = (err: unknown) => {
  const name = (err as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Please allow the camera for Kridha in your phone settings, then try again.';
  return 'The camera could not be opened. Please try again.';
};

export const TableScanner: React.FC<{ onTable: (code: string) => void }> = ({ onTable }) => {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onTable);
  found.current = onTable;
  const [visible, setVisible] = useState(!document.hidden);
  const [attempt, setAttempt] = useState(0);
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);

  // the camera is off while another app is in front
  useEffect(() => {
    const look = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!visible) return;
    let gone = false;
    let timer = 0;
    let stream: MediaStream | undefined;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PICTURE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

    /** True when the code opened a table. */
    const open = async (text: string) => {
      const code = tableCodeIn(text);
      if (!code) {
        setMessage(WRONG);
        return false;
      }
      setChecking(true);
      try {
        const snap = await getDoc(doc(db, TABLE_CODES, code));
        if (gone) return true;
        if (INITIAL_TABLES.some((t) => t.id === snap.data()?.tableId)) {
          navigator.vibrate?.(60);
          found.current(code);
          return true;
        }
        setMessage(WRONG);
      } catch (err) {
        console.error(err);
        if (!gone) setMessage(NO_INTERNET);
      }
      if (!gone) setChecking(false);
      return false;
    };

    const start = async () => {
      setProblem('');
      setChecking(false);
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera in this browser');
        const [{ default: jsQR }, camera] = await Promise.all([
          import('jsqr'),
          navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } } }).then((s) => {
            stream = s;
            if (gone) s.getTracks().forEach((t) => t.stop());
            return s;
          }),
        ]);
        const el = video.current;
        if (gone || !el) return;
        el.srcObject = camera;
        await el.play();

        const look = async () => {
          if (gone) return;
          const side = Math.min(el.videoWidth, el.videoHeight);
          if (side > 0) {
            ctx.drawImage(el, (el.videoWidth - side) / 2, (el.videoHeight - side) / 2, side, side, 0, 0, PICTURE, PICTURE);
            const qr = jsQR(ctx.getImageData(0, 0, PICTURE, PICTURE).data, PICTURE, PICTURE, { inversionAttempts: 'dontInvert' });
            if (qr?.data && (await open(qr.data))) return;
          }
          if (!gone) timer = window.setTimeout(look, LOOK_EVERY_MS);
        };
        void look();
      } catch (err) {
        if (gone) return;
        console.error(err);
        stream?.getTracks().forEach((t) => t.stop());
        setProblem(cameraProblem(err));
      }
    };
    void start();
    return () => {
      gone = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [visible, attempt]);

  return (
    <Shell>
      <div className="flex min-h-dvh flex-col bg-[#10201a] px-5 pb-8 pt-4 text-white">
        <header className="flex items-center justify-between">
          <LogoBadge className="h-12 w-12" />
          <LanguageSwitch />
        </header>

        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold leading-tight text-[#ffe2ae]" style={DISPLAY_FONT}>Scan your table</h1>
            <p className="text-sm text-[#c6d3cb]">Point the camera at the QR code on your table.</p>
          </div>

          <div className="relative aspect-square w-full max-w-[min(20rem,48dvh)] overflow-hidden rounded-3xl bg-[#1f4436]">
            <video ref={video} muted playsInline aria-label="Camera" className={`h-full w-full object-cover ${problem ? 'invisible' : ''}`} />
            {problem ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6">
                <CameraOff className="h-10 w-10 text-[#ffcf87]" />
                <p role="alert" className="text-sm font-bold">{problem}</p>
              </div>
            ) : (
              <span
                aria-hidden
                className={`absolute inset-6 rounded-2xl ring-4 transition-shadow ${message ? 'ring-rose-400' : checking ? 'ring-emerald-400' : 'ring-[#ffcf87]'}`}
              />
            )}
          </div>

          {problem ? (
            <ActionButton type="button" onClick={() => setAttempt((n) => n + 1)} className="max-w-[20rem]">
              <RotateCcw className="h-5 w-5" />
              <span>Try again</span>
            </ActionButton>
          ) : (
            <p role="status" className={`min-h-10 text-sm font-bold ${message ? 'text-[#ffb4a2]' : 'text-[#c6d3cb]'}`}>
              {message || (checking ? 'Opening your table…' : 'Only the QR codes on Kridha tables work here.')}
            </p>
          )}
        </div>
      </div>
    </Shell>
  );
};
