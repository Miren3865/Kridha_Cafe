import { CafeSettings } from '../types';
import {
  KotData,
  BillData,
  printKotTicket,
  printBillTicket,
  printTestKotTicket,
  printTestBillTicket,
} from './kotGenerator';

export interface PrintResponse {
  success: boolean;
  message: string;
}

/**
 * Prints a Kitchen Order Ticket (KOT) directly via the browser (0 client files required).
 */
export function sendKotToPrinter(
  kotData: KotData,
  _settings?: Partial<CafeSettings>,
  onAfterPrint?: () => void
): Promise<PrintResponse> {
  printKotTicket(kotData, onAfterPrint);
  return Promise.resolve({
    success: true,
    message: 'KOT print preview opened (select KITCHEN printer).',
  });
}

/**
 * Prints a Customer Bill receipt directly via the browser (0 client files required).
 */
export function sendBillToPrinter(
  billData: BillData,
  settings?: Partial<CafeSettings>,
  onAfterPrint?: () => void
): Promise<PrintResponse> {
  const enrichedBill: BillData = {
    ...billData,
    cafeName: billData.cafeName || settings?.cafeName,
    taxConfig: billData.taxConfig || settings?.taxConfig,
  };
  printBillTicket(enrichedBill, onAfterPrint);
  return Promise.resolve({
    success: true,
    message: 'Customer Bill print preview opened (select BILL printer).',
  });
}

/**
 * Sequentially prints enabled order documents (KOT -> Bill) without Chrome dropping the second dialog.
 */
export function printOrderDocuments(
  kotData: KotData,
  billData: BillData,
  settings?: Partial<CafeSettings>
): void {
  const wantKot = settings?.autoPrintKot !== false;
  const wantBill = settings?.autoPrintBill !== false;

  if (wantKot && wantBill) {
    sendKotToPrinter(kotData, settings, () => {
      sendBillToPrinter(billData, settings);
    });
  } else if (wantKot) {
    sendKotToPrinter(kotData, settings);
  } else if (wantBill) {
    sendBillToPrinter(billData, settings);
  }
}

/**
 * Triggers a test 80mm print slip for either BILL or KITCHEN directly in the browser.
 */
export function sendTestPrintForRole(
  role: 'bill' | 'kitchen',
  settings?: Partial<CafeSettings>
): Promise<PrintResponse> {
  if (role === 'bill') {
    printTestBillTicket();
    return Promise.resolve({
      success: true,
      message: `Opened 80mm Bill test slip — select "${settings?.billPrinterName || 'BILL'}" in Chrome print dialog.`,
    });
  }

  printTestKotTicket();
  return Promise.resolve({
    success: true,
    message: `Opened 80mm KOT test slip — select "${settings?.kitchenPrinterName || 'KITCHEN'}" in Chrome print dialog.`,
  });
}
