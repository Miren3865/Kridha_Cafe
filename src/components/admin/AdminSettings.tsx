import React, { useState } from 'react';
import { CafeLogo, CAFE_LOGO } from '../common/CafeLogo';
import { useCafe } from '../../context/CafeContext';
import {
  Coffee,
  Check,
  Info,
  Printer,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Zap,
  RefreshCw,
  Receipt,
} from 'lucide-react';
import { INITIAL_MENU } from '../../data/initialData';
import { sendTestPrintBoth, checkLocalDualPrinterService } from '../../utils/printerService';
import { OnlinePaymentSettings } from './OnlinePaymentSettings';
import { ImageUploadButton } from '../common/ImageUploadButton';

export const AdminSettings: React.FC = () => {
  const { resetDemoData, showConfirm, settings, updateSettings, isAutoPrintStation, toggleAutoPrintStation, addToast } = useCafe();
  const [resetDone, setResetDone] = useState(false);
  const [menuLoading, setMenuLoading] = useState(false);

  const handleLoadKridhaMenu = () => {
    showConfirm(
      'Load Kridha Menu',
      `This will DELETE all existing menu items and replace them with the ${INITIAL_MENU.length}-item Kridha menu (names and categories as on the counter billing screen). Orders and settings are not affected.`,
      async () => {
        setMenuLoading(true);
        try {
          const { collection, getDocs, doc, writeBatch } = await import('firebase/firestore');
          const { db } = await import('../../firebase');

          const oldSnap = await getDocs(collection(db, 'menuItems'));
          const ops: Array<{ type: 'delete' | 'set'; id: string; data?: unknown }> = [
            ...oldSnap.docs.map((d) => ({ type: 'delete' as const, id: d.id })),
            ...INITIAL_MENU.map((m) => ({ type: 'set' as const, id: m.id, data: m })),
          ];
          for (let i = 0; i < ops.length; i += 400) {
            const batch = writeBatch(db);
            ops.slice(i, i + 400).forEach((op) => {
              const ref = doc(db, 'menuItems', op.id);
              if (op.type === 'delete') batch.delete(ref);
              else batch.set(ref, op.data as Record<string, unknown>);
            });
            await batch.commit();
          }
          addToast(`Kridha menu loaded: ${INITIAL_MENU.length} items`, 'success');
        } catch (err) {
          console.error(err);
          addToast('Failed to load Kridha menu', 'error');
        } finally {
          setMenuLoading(false);
        }
      },
      { isDestructive: true, confirmText: 'Replace Menu' }
    );
  };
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
      printerModel: 'TVS RP 3200 LITE',
      billPrinterName: profile.billPrinterName || 'BILL',
      kitchenPrinterName: profile.kitchenPrinterName || 'KITCHEN',
      autoPrintKot: profile.autoPrintKot !== false,
      autoPrintBill: profile.autoPrintBill !== false,
    });
    setTimeout(() => {
      setIsSaving(false);
    }, 600);
  };

  const [localServiceStatus, setLocalServiceStatus] = useState<'unknown' | 'online' | 'offline'>('unknown');

  const handleCheckLocalService = async () => {
    const status = await checkLocalDualPrinterService();
    setLocalServiceStatus(status.online ? 'online' : 'offline');
  };

  const handleTestPrintBoth = async () => {
    setTestPrintStatus({ loading: true });
    const res = await sendTestPrintBoth(profile);
    setLocalServiceStatus(res.mode === 'local-service' ? 'online' : 'offline');
    setTestPrintStatus({
      loading: false,
      success: res.success,
      message: res.message,
    });
    setTimeout(() => {
      setTestPrintStatus(null);
    }, 7000);
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h2 className="text-xl font-extrabold text-stone-900 tracking-tight">SETTINGS & PREFERENCES</h2>
        <p className="text-xs text-stone-500 mt-0.5">Café profile, localized currency, and TVS kitchen receipt printer configuration</p>
      </div>

      {/* Two columns on a wide screen: profile, payment and menu on the left, the printer on the right */}
      <div className="grid grid-cols-1 xl:grid-cols-2 xl:grid-rows-[auto_auto_1fr] gap-6 items-start">
      {/* Café Profile Card */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4 xl:col-start-1">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-stone-900 text-sm flex items-center space-x-2">
            <Coffee className="w-4 h-4 text-amber-600" />
            <span>Café Profile</span>
          </h3>
                      <button
              onClick={handleSaveProfile}
              disabled={isSaving}
              className="px-4 py-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
            >
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-stone-500 font-semibold mb-1">Café Name</label>
            <input
              type="text"
              value={profile.cafeName}
              onChange={(e) => setProfile({ ...profile, cafeName: e.target.value })}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Upload Logo</label>
            <div className="flex items-center space-x-3">
              <CafeLogo src={profile.logoUrl} className="w-12 h-12" />
              {profile.logoUrl && profile.logoUrl.startsWith('http') && (
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, logoUrl: CAFE_LOGO })}
                  className="text-[11px] font-bold text-stone-500 hover:text-stone-800 underline"
                >
                  Use Kridha logo
                </button>
              )}
              {/* uploaded to Cloudinary; press Save Settings to keep it */}
              <ImageUploadButton
                tag="logo"
                maxSide={600}
                label={profile.logoUrl ? 'Change logo' : 'Upload logo'}
                onUploaded={(url) => setProfile({ ...profile, logoUrl: url })}
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Currency Symbol</label>
            <input
              type="text"
              value={profile.currencySymbol}
              onChange={(e) => setProfile({ ...profile, currencySymbol: e.target.value })}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Outlet Terminal</label>
            <input
              type="text"
              value={profile.outletTerminal}
              onChange={(e) => setProfile({ ...profile, outletTerminal: e.target.value })}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">Phone No</label>
            <input
              type="text"
              value={profile.cafePhone ?? ''}
              onChange={(e) => setProfile({ ...profile, cafePhone: e.target.value })}
              placeholder="9723442203"
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>

          <div>
            <label className="block text-stone-500 font-semibold mb-1">GST NO</label>
            <input
              type="text"
              value={profile.gstNumber ?? ''}
              onChange={(e) => setProfile({ ...profile, gstNumber: e.target.value })}
              placeholder="24ABCFK6606M1Z7"
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-stone-500 font-semibold mb-1">Business Address (Printed on Bill)</label>
            <input
              type="text"
              value={profile.cafeAddress ?? ''}
              onChange={(e) => setProfile({ ...profile, cafeAddress: e.target.value })}
              placeholder="51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat"
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-stone-500 font-semibold mb-1">Tax / GST Configuration</label>
            <input
              type="text"
              value={profile.taxConfig}
              onChange={(e) => setProfile({ ...profile, taxConfig: e.target.value })}
              className={`w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-700 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all`}
            />
          </div>
        </div>
      </div>

      {/* TVS RP 3200 LITE Thermal Printer Card */}
              <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-xs space-y-6 xl:col-start-2 xl:row-start-1 xl:row-span-3">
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
                    TVS RP 3200 LITE
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                    3" (80mm) Paper
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                    220 mm/s Speed
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 border border-stone-200">
                    Auto-Cutter
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Direct Web Print • No PC Files Needed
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

          {/* Direct Web Printer Labels & Auto-Print Options */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-amber-50/40 border border-amber-200 p-3.5 rounded-xl space-y-2">
                <span className="font-extrabold text-amber-950 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-amber-700" />
                  <span>BILL Printer (Customer Receipts)</span>
                </span>
                <input
                  type="text"
                  placeholder="BILL"
                  value={profile.billPrinterName ?? 'BILL'}
                  onChange={(e) => setProfile({ ...profile, billPrinterName: e.target.value })}
                  className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-lg font-mono font-bold text-stone-900 text-xs"
                />
                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="font-bold text-stone-700">Auto-Print Bill on Order</span>
                  <input
                    type="checkbox"
                    checked={profile.autoPrintBill !== false}
                    onChange={(e) => setProfile({ ...profile, autoPrintBill: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="bg-stone-50/80 border border-stone-200 p-3.5 rounded-xl space-y-2">
                <span className="font-extrabold text-stone-900 flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-stone-700" />
                  <span>KITCHEN Printer (KOT Tickets)</span>
                </span>
                <input
                  type="text"
                  placeholder="KITCHEN"
                  value={profile.kitchenPrinterName ?? 'KITCHEN'}
                  onChange={(e) => setProfile({ ...profile, kitchenPrinterName: e.target.value })}
                  className="w-full px-3 py-1.5 bg-white border border-stone-300 rounded-lg font-mono font-bold text-stone-900 text-xs"
                />
                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="font-bold text-stone-700">Auto-Print KOT on Order</span>
                  <input
                    type="checkbox"
                    checked={profile.autoPrintKot !== false}
                    onChange={(e) => setProfile({ ...profile, autoPrintKot: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Test Print Action Bar */}
          <div className="pt-2 border-t border-stone-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTestPrintBoth}
                disabled={testPrintStatus?.loading}
                className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 active:scale-95 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>{testPrintStatus?.loading ? 'Printing BILL + KOT...' : 'Test Print (BILL + KOT)'}</span>
              </button>

              <button
                type="button"
                onClick={handleCheckLocalService}
                title="Check if kridha-dual-printer.bat is running on this PC"
                className={`px-3 py-2 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  localServiceStatus === 'online'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : localServiceStatus === 'offline'
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {localServiceStatus === 'online'
                    ? 'Dual Print .bat: Connected'
                    : localServiceStatus === 'offline'
                    ? 'Dual Print .bat: Offline (Browser Fallback)'
                    : 'Check .bat Printer Helper'}
                </span>
              </button>
            </div>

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
                <span>Quick Setup Guide: Dual Printer Routing (BILL + KITCHEN via 1 .bat File)</span>
              </div>
              <div className="flex items-center gap-1.5 text-stone-500 text-[11px] font-bold">
                <span>{showIpGuide ? 'Hide Steps' : 'View Steps'}</span>
                {showIpGuide ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {showIpGuide && (
              <div className="p-4 pt-1 border-t border-stone-200/70 space-y-3 text-xs bg-white">
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-stone-700 leading-relaxed pt-2">
                  <li>Keep both thermal printers installed in Windows <strong>Printers &amp; scanners</strong> as <strong>{profile.billPrinterName || 'BILL'}</strong> and <strong>{profile.kitchenPrinterName || 'KITCHEN'}</strong>.</li>
                  <li>Copy the single <code className="bg-stone-100 px-1 rounded font-mono">kridha-dual-printer.bat</code> file onto the Counter PC and double-click it (uses built-in Windows PowerShell — no Node.js or extra files required).</li>
                  <li>Click <strong>Test Print (BILL + KOT)</strong> above — Customer Receipt silently prints on <strong>{profile.billPrinterName || 'BILL'}</strong> and KOT silently prints on <strong>{profile.kitchenPrinterName || 'KITCHEN'}</strong> at the same time without Chrome Destination dialog.</li>
                </ol>
              </div>
            )}
          </div>
        </div>

      <div className="xl:col-start-1">
        <OnlinePaymentSettings />
      </div>

      {/* Load Kridha Menu Card */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4 xl:col-start-1">
        <div>
          <h3 className="font-extrabold text-stone-900 text-sm flex items-center space-x-2">
            <Coffee className="w-4 h-4 text-amber-600" />
            <span>Load Kridha Menu</span>
          </h3>
          <p className="text-xs text-stone-500 mt-1 max-w-md">
            Replaces the current menu with the full Kridha menu ({INITIAL_MENU.length} items) with the same names and categories as the counter billing screen.
          </p>
        </div>
        <button
          onClick={handleLoadKridhaMenu}
          disabled={menuLoading}
          className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs flex items-center space-x-2 transition-colors active:scale-95 cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span>{menuLoading ? 'Loading...' : 'Load Kridha Menu Now'}</span>
        </button>
      </div>
      </div>
    </div>
  );
};
