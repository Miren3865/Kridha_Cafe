import React, { useState } from 'react';
import { useCafe } from '../../context/CafeContext';
import {
  Coffee,
  RotateCcw,
  Shield,
  Check,
  Info,
  Printer,
  Wifi,
  Send,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Server,
  Zap,
  Cable,
  Smartphone,
  Monitor,
} from 'lucide-react';
import { sendTestPrintToWifi } from '../../utils/wifiPrint';

export const AdminSettings: React.FC = () => {
  const { resetDemoData, settings, updateSettings, currentRole, isAutoPrintStation, toggleAutoPrintStation } = useCafe();
  const isKunafaAdmin = currentRole === 'admin_kunafa';
  const [resetDone, setResetDone] = useState(false);
  const [showIpGuide, setShowIpGuide] = useState(false);

  const handleReset = () => {
    resetDemoData();
    setResetDone(true);
    setTimeout(() => setResetDone(false), 3000);
  };

  const [profile, setProfile] = useState(settings);

  // Sync profile when settings from DB changes (e.g. initial load)
  React.useEffect(() => {
    if (settings) setProfile(settings);
  }, [settings]);

  const [isSaving, setIsSaving] = useState(false);
  const [testPrintStatus, setTestPrintStatus] = useState<{ loading: boolean; message?: string; success?: boolean } | null>(null);

  const handleSaveProfile = () => {
    setIsSaving(true);
    updateSettings({
      ...profile,
      printerMode: profile.printerMode || 'pc_bridge',
    });
    setTimeout(() => {
      setIsSaving(false);
    }, 600);
  };

  const handleTestPrint = async () => {
    setTestPrintStatus({ loading: true });
    const res = await sendTestPrintToWifi(
      profile.printBridgeUrl,
      profile.printerIp,
      profile.printerPort,
      {
        printerMode: profile.printerMode || 'pc_bridge',
        allowRawBtDeepLink: true,
      }
    );
    setTestPrintStatus({
      loading: false,
      success: res.success,
      message: res.message,
    });
    setTimeout(() => {
      setTestPrintStatus(null);
    }, 6000);
  };

  return (
    <div className="max-w-3xl space-y-6 pb-8">
      <div>
        <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">SETTINGS & PREFERENCES</h2>
        <p className="text-xs text-stone-500 mt-0.5">Café profile, localized currency, and TVS kitchen receipt printer configuration</p>
      </div>

      {/* Café Profile Card */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-stone-900 text-sm flex items-center space-x-2">
            <Coffee className="w-4 h-4 text-amber-600" />
            <span>Café Profile</span>
          </h3>
          {!isKunafaAdmin && (
            <button
              onClick={handleSaveProfile}
              disabled={isSaving}
              className="px-4 py-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-stone-500 font-semibold mb-1">Café Name</label>
            <input
              type="text"
              value={profile.cafeName}
              onChange={(e) => setProfile({ ...profile, cafeName: e.target.value })}
              disabled={isKunafaAdmin}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all ${isKunafaAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
            />
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Upload Logo</label>
            <div className="flex items-center space-x-3">
              {profile.logoUrl && (
                <div className="w-10 h-10 rounded-lg bg-white border border-stone-200 p-1 shrink-0 overflow-hidden shadow-xs">
                  <img src={profile.logoUrl} alt="Preview" className="w-full h-full object-contain" />
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      setProfile({ ...profile, logoUrl: reader.result as string });
                    };
                    reader.readAsDataURL(file);
                  }
                }}
                disabled={isKunafaAdmin}
                className={`w-full text-sm text-stone-600 file:mr-3 file:py-1.5 file:px-4 file:rounded-full file:border file:border-amber-300 file:text-xs file:font-bold file:bg-amber-100 file:text-amber-900 hover:file:bg-amber-200 file:cursor-pointer transition-all ${isKunafaAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Currency Symbol</label>
            <input
              type="text"
              value={profile.currencySymbol}
              onChange={(e) => setProfile({ ...profile, currencySymbol: e.target.value })}
              disabled={isKunafaAdmin}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all ${isKunafaAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
            />
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Outlet Terminal</label>
            <input
              type="text"
              value={profile.outletTerminal}
              onChange={(e) => setProfile({ ...profile, outletTerminal: e.target.value })}
              disabled={isKunafaAdmin}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all ${isKunafaAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-stone-500 font-semibold mb-1">Tax / GST Configuration</label>
            <input
              type="text"
              value={profile.taxConfig}
              onChange={(e) => setProfile({ ...profile, taxConfig: e.target.value })}
              disabled={isKunafaAdmin}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all ${isKunafaAdmin ? 'opacity-70 cursor-not-allowed' : ''}`}
            />
          </div>
        </div>
      </div>

      {/* TVS RP 3230 ABW Thermal Printer Card */}
      {!isKunafaAdmin && (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-xs space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 shrink-0 shadow-xs">
                <Printer className="w-6 h-6" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-extrabold text-stone-900 text-base">
                    Kitchen Thermal Printer
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-stone-900 text-amber-400 border border-stone-800 shadow-2xs">
                    TVS RP 3230 ABW
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                    3" (80mm) Paper
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                    230 mm/s High-Speed
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                    Auto-Cutter + Buzzer
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                    USB • Wi-Fi • LAN
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveProfile}
              disabled={isSaving}
              className="px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 active:scale-95 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Printer'}</span>
            </button>
          </div>

          {/* Kitchen Auto-Print Station Mode Spotlight Card */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              isAutoPrintStation
                ? 'bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-50 border-emerald-300 shadow-xs'
                : 'bg-stone-50/80 border-stone-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isAutoPrintStation
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-stone-900">
                      Kitchen Auto-Print Station Mode
                    </span>
                    {isAutoPrintStation ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-600 text-white animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                        ACTIVE (LISTENING)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-stone-600">
                        OFF
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 mt-0.5">
                    {isAutoPrintStation
                      ? 'This Counter PC is listening live! Incoming orders from any terminal will automatically print KOT here.'
                      : 'Turn ON on this Counter PC screen to automatically print KOT tickets whenever an order is placed.'}
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0 self-end sm:self-center">
                <input
                  type="checkbox"
                  checked={isAutoPrintStation}
                  onChange={toggleAutoPrintStation}
                  className="sr-only peer"
                />
                <div className="w-12 h-6 bg-stone-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600 shadow-inner"></div>
              </label>
            </div>
          </div>

          {/* Setup Mode Selector (Windows PC Counter vs Tablet/Mobile) */}
          <div className="space-y-2">
            <span className="text-xs font-extrabold text-stone-700 uppercase tracking-wider block">
              Device Setup Type
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setProfile({ ...profile, printerMode: 'pc_bridge' })}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                  (profile.printerMode || 'pc_bridge') === 'pc_bridge'
                    ? 'bg-amber-50/90 border-amber-400 shadow-2xs ring-1 ring-amber-400/40'
                    : 'bg-stone-50/60 border-stone-200 hover:bg-stone-100/70'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    (profile.printerMode || 'pc_bridge') === 'pc_bridge'
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-stone-900 block">
                    Windows PC Counter (Recommended)
                  </span>
                  <span className="text-[10px] text-stone-500 block mt-0.5">
                    Uses local PC Print Bridge (port 8080) or USB / Default Windows Printer
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setProfile({ ...profile, printerMode: 'tablet_mobile' })}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                  profile.printerMode === 'tablet_mobile'
                    ? 'bg-amber-50/90 border-amber-400 shadow-2xs ring-1 ring-amber-400/40'
                    : 'bg-stone-50/60 border-stone-200 hover:bg-stone-100/70'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    profile.printerMode === 'tablet_mobile'
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-stone-900 block">
                    Tablet & Mobile Only (RawBT)
                  </span>
                  <span className="text-[10px] text-stone-500 block mt-0.5">
                    Android Wi-Fi printing via RawBT app (for handhelds)
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Network / Bridge Configuration */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-stone-500" />
                <span>Wi-Fi / LAN Network Configuration (Port 9100)</span>
              </span>
              <span className="text-[11px] text-stone-400 font-medium">TVS RP 3230 Wi-Fi IP</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-stone-50/70 border border-stone-200 p-3 rounded-xl space-y-1">
                <label className="block text-stone-700 font-bold flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5 text-amber-600" />
                  <span>Printer IP Address</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 192.168.1.100"
                  value={profile.printerIp || ''}
                  onChange={(e) => setProfile({ ...profile, printerIp: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg font-mono font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all text-xs"
                />
                <span className="text-[10px] text-stone-400 block">
                  Wi-Fi IP printed on TVS self-test slip
                </span>
              </div>

              <div className="bg-stone-50/70 border border-stone-200 p-3 rounded-xl space-y-1">
                <label className="block text-stone-700 font-bold flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-amber-600" />
                  <span>RAW TCP Port</span>
                </label>
                <input
                  type="number"
                  placeholder="9100"
                  value={profile.printerPort || 9100}
                  onChange={(e) => setProfile({ ...profile, printerPort: Number(e.target.value) || 9100 })}
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg font-mono font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all text-xs"
                />
                <span className="text-[10px] text-stone-400 block">
                  Standard ESC/POS RAW TCP port (Default: 9100)
                </span>
              </div>

              {(profile.printerMode || 'pc_bridge') === 'pc_bridge' && (
                <div className="sm:col-span-2 bg-stone-50/70 border border-stone-200 p-3 rounded-xl space-y-1">
                  <label className="block text-stone-700 font-bold flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-amber-600" />
                    <span>Local Print Bridge Server URL</span>
                  </label>
                  <input
                    type="text"
                    placeholder="http://localhost:8080"
                    value={profile.printBridgeUrl || 'http://localhost:8080'}
                    onChange={(e) => setProfile({ ...profile, printBridgeUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg font-mono text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all text-xs"
                  />
                  <span className="text-[10px] text-stone-400 block">
                    Local bridge on PC (started with <code className="bg-stone-200 px-1 py-0.5 rounded text-[10px] text-stone-700 font-mono">start-wifi-printer.bat</code>)
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Test Print Action Bar */}
          <div className="pt-2 border-t border-stone-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleTestPrint}
              disabled={testPrintStatus?.loading}
              className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 active:scale-95 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {testPrintStatus?.loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Testing Connection to TVS RP 3230...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-amber-400" />
                  <span>Send Test Print to TVS RP 3230</span>
                </>
              )}
            </button>

            {testPrintStatus?.message && (
              <div
                className={`text-xs px-3.5 py-2 rounded-xl border flex items-center gap-2 font-bold animate-fadeIn ${
                  testPrintStatus.success
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-red-50 text-red-800 border-red-300'
                }`}
              >
                {testPrintStatus.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{testPrintStatus.message}</span>
              </div>
            )}
          </div>

          {/* Collapsible Step-by-Step Setup Guide */}
          <div className="border border-stone-200/90 rounded-xl overflow-hidden bg-stone-50/50">
            <button
              type="button"
              onClick={() => setShowIpGuide(!showIpGuide)}
              className="w-full p-3.5 flex items-center justify-between text-left hover:bg-stone-100/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-stone-900 font-extrabold text-xs">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Quick Setup Guide: Counter PC Thermal Printing (Wi-Fi / USB)</span>
              </div>
              <div className="flex items-center gap-1.5 text-stone-500 text-[11px] font-bold">
                <span>{showIpGuide ? 'Hide Steps' : 'View Steps'}</span>
                {showIpGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {showIpGuide && (
              <div className="p-4 pt-1 border-t border-stone-200/70 space-y-3 text-xs bg-white">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {/* Method A: Windows PC Wi-Fi/LAN Bridge */}
                  <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                    <div className="flex items-center gap-2 font-extrabold text-amber-950 text-xs">
                      <Monitor className="w-4 h-4 text-amber-700" />
                      <span>Option 1: Counter PC via Wi-Fi / LAN Bridge</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-[11px] text-amber-900/90 leading-relaxed pl-1">
                      <li>Find Printer IP: Turn printer <strong>OFF</strong>, hold <strong>FEED</strong>, turn <strong>ON</strong>; release after 2 beeps.</li>
                      <li>Enter the Printer IP &amp; Port <strong>9100</strong> above and click <strong>Save Printer</strong>.</li>
                      <li>Double-click <code className="bg-amber-100 px-1 rounded font-mono">start-wifi-printer.bat</code> on the Counter PC (runs on port <strong>8080</strong>).</li>
                      <li>Orders placed at the Counter PC print silently with auto-cut &amp; buzzer!</li>
                    </ol>
                  </div>

                  {/* Method B: USB / Windows Default Printer Silent Print */}
                  <div className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 space-y-2">
                    <div className="flex items-center gap-2 font-extrabold text-stone-900 text-xs">
                      <Cable className="w-4 h-4 text-stone-700" />
                      <span>Option 2: Counter PC via USB (Silent Chrome Print)</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-[11px] text-stone-700 leading-relaxed pl-1">
                      <li>Connect the thermal printer via USB and set it as the <strong>Windows Default Printer</strong>.</li>
                      <li>Launch the POS using <code className="bg-stone-200 px-1 rounded font-mono">launch-pos-silent-print.bat</code> (<code className="font-mono">--kiosk-printing</code>).</li>
                      <li>If the Wi-Fi bridge isn't running, the app automatically falls back to silent Windows print!</li>
                    </ol>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Seed Materials Card - Hidden for Kunafa Admin */}
      {!isKunafaAdmin && (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-extrabold text-stone-900 text-sm flex items-center space-x-2">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Seed Required Materials</span>
              </h3>
              <p className="text-xs text-stone-500 mt-1 max-w-md">
                Automatically creates all the required materials (Coffee, Milk, Sugar, etc.) needed by your current Menu Items, so you don't have to add them one by one.
              </p>
            </div>
          </div>

          <button
            onClick={async () => {
              try {
                const { doc, setDoc, getDocs, collection, deleteDoc } = await import('firebase/firestore');
                const { db } = await import('../../firebase');
                
                // Clear old stockItems collection
                const oldSnap = await getDocs(collection(db, 'stockItems'));
                await Promise.all(oldSnap.docs.map(d => deleteDoc(d.ref)));
                
                // Clear materials and stockBalances just in case
                const oldMaterials = await getDocs(collection(db, 'materials'));
                await Promise.all(oldMaterials.docs.map(d => deleteDoc(d.ref)));
                const oldBalances = await getDocs(collection(db, 'stockBalances'));
                await Promise.all(oldBalances.docs.map(d => deleteDoc(d.ref)));

                const requiredItems = [
                  { id: 'st-coffee', name: 'Coffee Beans', unit: 'KG', minThreshold: 2, costPerUnit: 800 },
                  { id: 'st-milk', name: 'Milk', unit: 'L', minThreshold: 10, costPerUnit: 60 },
                  { id: 'st-sugar', name: 'Sugar', unit: 'KG', minThreshold: 5, costPerUnit: 45 },
                  { id: 'st-lemons', name: 'Fresh Lemons & Mint', unit: 'KG', minThreshold: 1, costPerUnit: 120 },
                  { id: 'st-tea', name: 'Tea Leaves', unit: 'KG', minThreshold: 1, costPerUnit: 600 },
                  { id: 'st-bread', name: 'Bread', unit: 'Packs', minThreshold: 5, costPerUnit: 40 },
                  { id: 'st-cheese', name: 'Cheese', unit: 'KG', minThreshold: 2, costPerUnit: 450 },
                  { id: 'st-potatoes', name: 'Potatoes', unit: 'KG', minThreshold: 10, costPerUnit: 30 },
                  { id: 'st-chocolate', name: 'Cocoa & Brownie Mix', unit: 'KG', minThreshold: 2, costPerUnit: 500 },
                  { id: 'st-icecream', name: 'Vanilla Ice Cream', unit: 'L', minThreshold: 2, costPerUnit: 200 },
                ];
                for (const item of requiredItems) {
                  // Insert into materials
                  await setDoc(doc(db, 'materials', item.id), item);
                  // Insert into stockBalances
                  await setDoc(doc(db, 'stockBalances', item.id), {
                    id: item.id,
                    materialId: item.id,
                    available: 0,
                    status: 'out',
                    lastRestocked: new Date().toISOString().split('T')[0]
                  });
                }
                alert('Successfully seeded all required materials and stock balances!');
              } catch (err) {
                console.error(err);
                alert('Failed to seed materials');
              }
            }}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center space-x-2 transition-colors active:scale-95 cursor-pointer"
          >
            <Check className="w-4 h-4 text-emerald-100" />
            <span>Seed Materials Now</span>
          </button>
        </div>
      )}

    </div>
  );
};
