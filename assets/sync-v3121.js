import {completedISO,fmtDate,vnISO} from './data.js';
export const SLOTS=[17*60+17,17*60+30,17*60+37,17*60+47,18*60+7,18*60+37,19*60+17,20*60+37,23*60+17,7*60+17].sort((a,b)=>a-b);
export function nextSlot(now=new Date()){
  const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const m=Number(p.find(x=>x.type==='hour').value)*60+Number(p.find(x=>x.type==='minute').value);
  const n=SLOTS.find(x=>x>m)??SLOTS[0];return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}${n<=m?' ngày mai':''}`;
}
export function statusView(h,s,now=new Date()){
  const t=completedISO(now), today=vnISO(now), fresh=!!h?.revision&&h.updatedThrough===t&&h.expectedThrough===t&&!!h.coverage?.[t.slice(0,4)]&&!h.coverage[t.slice(0,4)].missing?.includes(t);
  const matched=s?.targetDate===t&&s?.revision===h?.revision&&s?.state==='complete'&&s.verifiedStations===s.expectedStations;
  return {t,fresh,title:fresh?(t===today?'Đã cập nhật kết quả hôm nay':'Đã cập nhật kỳ gần nhất · chờ kỳ hôm nay'):'Chưa đủ dữ liệu kỳ gần nhất',details:matched?`${s.verifiedStations}/${s.expectedStations} đài · 2 nguồn đối chiếu`:'',checked:s?.checkedAt?new Date(s.checkedAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—'};
}
export function installSync({onRevision}){
  const host=document.getElementById('syncV3121');if(!host)return;
  let busy=false,last=null;
  const get=async path=>{const r=await fetch(`${path}?sync=${Math.floor(Date.now()/30000)}`,{cache:'no-store'});if(!r.ok)throw Error(String(r.status));return r.json()};
  const title=host.querySelector('[data-sync-title]'),detail=host.querySelector('[data-sync-detail]'),button=host.querySelector('button');
  async function check(manual=false){if(busy||(!manual&&document.hidden))return;busy=true;button.disabled=true;
    try{const h=await get('./data/history/derived/health.json');const s=await get('./data/history/derived/sync-v3121.json').catch(()=>null);const v=statusView(h,s);
      title.textContent=v.title;host.dataset.fresh=String(v.fresh);detail.textContent=`Có dữ liệu đến ${fmtDate(h.updatedThrough)} · Cần ${fmtDate(v.t)}${v.details?' · '+v.details:''} · Crawl ghi nhận: ${v.checked} · Lịch dự kiến: ${nextSlot()}`;
      const key=`${h.revision}:${h.updatedThrough}:${h.expectedThrough}`;if(manual||(last!==null&&key!==last)||last===null){await onRevision();}last=key;
    }catch(e){title.textContent='Không xác minh được dữ liệu mới';detail.textContent='Kiểm tra kết nối rồi thử lại; kết quả đang hiển thị có thể là bản cũ.';host.dataset.fresh='false';}finally{busy=false;button.disabled=false;}}
  button.addEventListener('click',()=>check(true));document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});window.addEventListener('online',()=>check(true));setInterval(()=>check(),90000);check();
}
