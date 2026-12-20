import React, { useState } from 'react';
import { ArrowRight, CircleCheck, Download, EllipsisVertical, Share, SquarePlus } from 'lucide-react';
import { continueInBrowser, installApp, isIPhone, useCanInstall, useJustInstalled } from '../../services/customerPwa';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { CAFE_FRONT } from './PhoneGate';
import { ActionButton, DISPLAY_FONT, LogoBadge, Shell } from './ui';

const IPHONE_STEPS = [
  { Icon: Share, text: 'Tap the Share button of your browser' },
  { Icon: SquarePlus, text: 'Choose "Add to Home Screen"' },
  { Icon: CircleCheck, text: 'Tap "Add"' },
];
const ANDROID_STEPS = [
  { Icon: EllipsisVertical, text: 'Tap the three dots at the top of Chrome' },
  { Icon: SquarePlus, text: 'Choose "Install app" or "Add to Home screen"' },
  { Icon: CircleCheck, text: 'Tap "Install"' },
];

/** After scanning a table in the browser: download the app, or go on here. */
export const InstallScreen: React.FC<{ onContinue: () => void }> = ({ onContinue }) => {
  const canInstall = useCanInstall();
  const installed = useJustInstalled();
  const [accepted, setAccepted] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const done = installed || accepted;

  const download = async () => {
    // Chrome is not always ready to install by itself (an iPhone never is): the steps by hand then
    if (!canInstall) return setShowSteps(true);
    try {
      if ((await installApp()) === 'accepted') setAccepted(true);
    } catch (err) {
      console.error(err);
      setShowSteps(true);
    }
  };
  const goOn = () => {
    continueInBrowser();
    onContinue();
  };

  return (
    <Shell>
      <div className="relative flex min-h-dvh flex-col bg-night-227 text-white">
        <div className="absolute inset-x-0 top-0 h-[55dvh] overflow-hidden" aria-hidden>
          <img src={CAFE_FRONT} alt="" className="h-full w-full object-cover" />
          <span className="absolute inset-0 bg-gradient-to-b from-night-227/30 via-night-227/40 to-night-227" />
        </div>
        <div className="relative flex justify-end p-4">
          <LanguageSwitch className="bg-night-227/80!" />
        </div>

        <div className="relative mt-auto space-y-5 px-5 pb-6 pt-24 text-center">
          <LogoBadge className="h-20 w-20" />
          {done ? (
            <div role="status" className="space-y-2">
              <h1 className="text-3xl font-semibold leading-tight text-glow-924" style={DISPLAY_FONT}>The app is being added</h1>
              <p className="text-sm text-night-855">Open Kridha from your home screen, then scan the QR code on your table. Your name and number are asked only the first time.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold leading-tight text-glow-924" style={DISPLAY_FONT}>Order with the Kridha app</h1>
              <p className="text-sm text-night-855">Give your name and number just once. After that, scan your table in the app and the menu opens right away.</p>
            </div>
          )}

          {showSteps && !done && (
            <ol className="space-y-2.5 text-left">
              {(isIPhone() ? IPHONE_STEPS : ANDROID_STEPS).map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3">
                  <Icon className="h-5 w-5 shrink-0 text-glow-881" />
                  <span className="text-sm font-bold">{text}</span>
                </li>
              ))}
            </ol>
          )}

          <div className="space-y-3">
            {!done && (!showSteps || canInstall) && (
              <ActionButton type="button" onClick={download}>
                <Download className="h-5 w-5" />
                <span>Download app</span>
              </ActionButton>
            )}
            <ActionButton type="button" tone="dark" onClick={goOn}>
              <span>Continue to order here</span>
              <ArrowRight className="h-5 w-5" />
            </ActionButton>
          </div>
        </div>
      </div>
    </Shell>
  );
};
