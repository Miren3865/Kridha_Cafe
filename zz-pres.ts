const q=new URLSearchParams(location.search).get('m');
const people=q==='old'?[{tableId:'tbl-1',at:Date.now()}]:[{tableId:'tbl-1',at:Date.now(),name:'Test Guest',phone:'9876543210'}];const tableIds=new Set(['tbl-1']);
export const useBrowsingTables=()=>({tableIds,people});
