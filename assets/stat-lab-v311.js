import {analyze} from './stat-model-v311.js';
import {loadHealth,loadHistoryIndex,esc,completedISO,invalidateHistory} from './data.js';
import {XSMN_SCHEDULE} from './history.js';
const pct=x=>Number.isFinite(x)?(100*x).toFixed(2)+'%':'—';
const num=x=>Number.isFinite(x)?x.toFixed(4):'—';
const signed=x=>Number.isFinite(x)?(x>=0?'+':'')+(x*100).toFixed(2)+' pp':'—';
let last=null,running=false;
export function renderStatLab(){
 const root=document.querySelector('#statLab');if(!root||running)return;
 document.querySelector('#statRun').onclick=()=>run(root);
 if(last){display(root,last);return}
 root.innerHTML='<p>Nhấn chạy để tải lịch sử và kiểm định. Kết quả chỉ dùng nghiên cứu, không phải tín hiệu đặt cược.</p>';
}
async function run(root){
 if(running)return;running=true;const b=document.querySelector('#statRun');b.disabled=true;root.textContent='Đang tải lịch sử và chạy kiểm định…';
 try{
 invalidateHistory();const h=await loadHealth();const end=h.updatedThrough<completedISO()?h.updatedThrough:completedISO();
 if(!end||end<'2015-01-01')throw Error('Thiếu lịch sử kiểm định');
 const idx=await loadHistoryIndex('2010-01-01',end);
 if(idx.revision!==h.revision)throw Error('Revision thay đổi, vui lòng tải lại.');
 last={...analyze(idx.dates,XSMN_SCHEDULE,end),revision:h.revision};display(root,last);
 }catch(e){root.textContent='Không thể chạy: '+(e.message||e);last=null}
 finally{running=false;b.disabled=false}
}
function display(root,r){
 const rows=r.models.map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+m.hits+'/'+m.n+'</td><td>'+pct(m.rate)+'</td><td>'+signed(m.n?m.rate-r.conditional:NaN)+'</td><td>'+num(m.adjustedP)+'</td><td>'+num(m.meanLogLoss)+'</td></tr>').join('');
 const ys=Object.keys(r.models[0].years);
 const yearly=ys.map(y=>'<tr><td>'+y+'</td><td>'+r.models[0].years[y].n+'</td><td>'+pct(r.models[0].years[y].baseline)+'</td>'+r.models.map(m=>'<td>'+pct(m.years[y].rate)+'</td>').join('')+'</tr>').join('');
 const evidence=r.models.some(m=>m.adjustedP!==null&&m.adjustedP<.05&&m.rate>r.conditional&&m.n>=100);
 const verdict=r.eligible===0?'Không có mẫu hợp lệ.':evidence?'Có tín hiệu thống kê sơ bộ; cần kiểm định live độc lập.':'Chưa có bằng chứng vượt ngẫu nhiên sau hiệu chỉnh.';
 root.innerHTML='<div class="card"><h3>Walk-forward · Đài 1 · Top 2</h3><p>Huấn luyện từ 2010; kiểm định '+r.testStart+' → '+esc(r.end)+' · revision '+esc(r.revision)+'</p><p><b>'+r.eligible.toLocaleString('vi-VN')+'</b> kỳ hợp lệ · '+r.missing+' ngày không có dữ liệu · '+r.excluded+' ngày thiếu đài 1 / không hợp lệ · '+r.warmup+' ngày thiếu lịch sử.</p><p>Baseline lý thuyết: <b>'+pct(r.p0)+'</b> · random có điều kiện theo số đuôi phân biệt: <b>'+pct(r.conditional)+'</b>.</p><p><b>'+verdict+'</b></p></div><div class="card"><h3>So sánh ba mô hình</h3><div style="overflow-x:auto"><table class="stat-lab-table"><thead><tr><th>Mô hình</th><th>Hit / N</th><th>Hit rate</th><th>Chênh</th><th>p hiệu chỉnh</th><th>Log loss</th></tr></thead><tbody>'+rows+'</tbody></table></div><small>p một phía xấp xỉ chuẩn, Bonferroni 3 mô hình. Log loss random = 4,6052; càng thấp càng tốt. Giả định độc lập giữa các kỳ; chưa kiểm định live.</small></div><div class="card"><h3>Kiểm định phân bố 00–99</h3><p>Chi-square (99 bậc tự do): '+num(r.chi)+' · p xấp xỉ: '+num(r.chiP)+'</p><div class="stat-lab-hist">'+r.counts.map((c,i)=>'<div title="'+String(i).padStart(2,'0')+': '+c+'" style="height:'+Math.min(100,100*c/Math.max(1,...r.counts))+'%"></div>').join('')+'</div><small>Tần suất thực tế của đài 1 trong tập kiểm định; lệch phân bố không chứng minh dự đoán được.</small></div><div class="card"><h3>Kết quả theo năm</h3><div style="overflow-x:auto"><table class="stat-lab-table"><thead><tr><th>Năm</th><th>N</th><th>Random</th><th>Toàn miền</th><th>Bayesian</th><th>Rolling</th></tr></thead><tbody>'+yearly+'</tbody></table></div><small>Mỗi ngày chỉ dùng kết quả từ các ngày trước; tham số cố định, không tối ưu theo kết quả. Không suy ra lợi nhuận hay đảm bảo trúng.</small></div><button id="statExport" type="button">Xuất báo cáo JSON</button>';
 document.querySelector('#statExport').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='xskt2-stat-lab-v311.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
}
