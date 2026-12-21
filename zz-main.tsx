import React from 'react';import {createRoot} from 'react-dom/client';import './src/index.css';import {SeatMap} from './src/components/common/SeatMap';
(window as any).AW=new URLSearchParams(location.search).get('m')==='old'?[]:[{id:'a',tableId:'tbl-1',name:'Pay Guest',phone:'9123456780',amount:1,createdAt:{toMillis:()=>Date.now()-240000}}];
const tables:any=['1','2'].map(n=>({id:'tbl-'+n,number:n,name:'Table '+n,status:'available',seats:4,capacity:4}));
localStorage.setItem('kridha_seatmap_view','2d');
createRoot(document.getElementById('r')!).render(<SeatMap tables={tables} onTableClick={t=>{(window as any).OPENED=t.number}}/>);
