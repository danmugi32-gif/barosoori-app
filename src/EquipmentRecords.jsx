import { useState } from 'react'
import { BadgeCheck, CalendarDays, ChevronRight, FileCheck2, MapPin, PackageCheck, ReceiptText, ShieldCheck, Snowflake, Wrench, X } from 'lucide-react'
import './equipment-records.css'

const records = [
  {
    id: 'ice-maker', name: '제빙기', model: '호시자키 IM-45', place: '바 카운터', icon: Snowflake,
    services: [{ date: '2026.11.12', title: '냉각 불량 수리', parts: '냉매 충전 · 급수 밸브 교체', amount: 118000, warranty: '2026.12.12', invoice: '2026-11-12-001' }, { date: '2026.05.08', title: '정기 점검', parts: '세척 · 급수 라인 점검', amount: 45000, warranty: '2026.06.07', invoice: '2026-05-08-001' }],
  },
  {
    id: 'freezer', name: '냉동고', model: '라셀르 LS-600', place: '주방 안쪽', icon: Snowflake,
    services: [{ date: '2026.09.03', title: '냉기 약화 수리', parts: '응축기 팬 모터 교체', amount: 95000, warranty: '2026.10.03', invoice: '2026-09-03-001' }],
  },
  {
    id: 'coffee', name: '커피머신', model: '시모넬리 아피아 II', place: '바 카운터', icon: Wrench,
    services: [{ date: '2026.08.18', title: '추출 압력 점검', parts: '그룹헤드 가스켓 교체 · 세척', amount: 68000, warranty: '2026.09.17', invoice: '2026-08-18-001' }],
  },
]

const won = amount => `${new Intl.NumberFormat('ko-KR').format(amount)}원`

export default function EquipmentRecords() {
  const [receipt, setReceipt] = useState(null)
  const currentDate = '2026.11.20'
  const services = records.flatMap(device => device.services.map(service => ({ ...service, equipmentName: device.name, deviceId: device.id })))
  const activeWarranties = services.filter(item => item.warranty.replaceAll('.', '') >= currentDate.replaceAll('.', '')).length

  return <>
    <main className="form-page equipment-records-page">
      <div className="eyebrow">MY EQUIPMENT <span className="records-demo"><BadgeCheck size={12}/> 시연용 예시</span></div>
      <h1>매장 장비 이력,<br/>한곳에서 관리해요</h1>
      <p className="muted intro">수리 내역과 보증 기간, 세금계산서를 장비별로 모아두세요.</p>

      <section className="records-summary">
        <div><small>관리 중인 장비</small><b>3<em>대</em></b></div><i/><div><small>보증 진행 중</small><b>{activeWarranties}<em>건</em></b></div><i/><div><small>보관 영수증</small><b>{services.length}<em>건</em></b></div>
      </section>

      <div className="records-section-heading"><div><small>MY ASSETS</small><h2>우리 매장 장비</h2></div><span><MapPin size={12}/> 강남 브루잉 카페</span></div>
      <div className="device-record-list">{records.map(device => {
        const Icon = device.icon
        const latest = device.services[0]
        const warrantyActive = latest.warranty.replaceAll('.', '') >= currentDate.replaceAll('.', '')
        return <article className="device-record-card" key={device.id}>
          <div className="device-record-head"><span className={`device-record-icon ${device.id}`}><Icon size={20}/></span><div><b>{device.name}</b><small>{device.model} · {device.place}</small></div><ChevronRight size={16}/></div>
          <div className="device-latest"><span><CalendarDays size={13}/> 최근 수리 {latest.date}</span><b>{latest.title}</b><small>교체 부품 · {latest.parts}</small></div>
          <div className={`warranty-strip ${warrantyActive ? 'active' : 'expired'}`}><ShieldCheck size={14}/><span><b>{warrantyActive ? 'A/S 보증 중' : 'A/S 보증 기간 종료'}</b><small>{warrantyActive ? `보증 만료 ${latest.warranty}` : `보증 종료 ${latest.warranty}`}</small></span><PackageCheck size={16}/></div>
          <div className="device-record-foot"><span>{won(latest.amount)} <small>수리비</small></span><button onClick={() => setReceipt({ ...latest, equipmentName: device.name, model: device.model })}><ReceiptText size={14}/> 세금계산서 보기</button></div>
        </article>
      })}</div>

      <section className="records-benefit"><FileCheck2 size={17}/><span><b>부가세 신고나 매장 양도 때도 간편하게</b><small>수리 일자, 교체 부품, 보증 정보와 증빙 서류를 장비별로 모아볼 수 있어요.</small></span></section>
      <div className="records-footnote">지금 보이는 내역은 화면 예시를 위한 시연 데이터입니다.</div>
    </main>

    {receipt && <div className="backdrop" onClick={() => setReceipt(null)}><section className="modal receipt-preview-modal" onClick={event => event.stopPropagation()}><button className="close" onClick={() => setReceipt(null)} aria-label="닫기"><X size={18}/></button><span className="receipt-preview-icon"><FileCheck2 size={20}/></span><div className="eyebrow">E-TAX INVOICE</div><h2>전자세금계산서</h2><p>{receipt.date} 발급 · 발급 번호 {receipt.invoice}</p><div className="invoice-preview"><div><span>공급받는 자</span><b>강남 브루잉 카페</b></div><div><span>수리 장비</span><b>{receipt.equipmentName} · {receipt.model}</b></div><div><span>수리 내용</span><b>{receipt.parts}</b></div><div><span>A/S 보증 만료</span><b>{receipt.warranty}</b></div><div className="invoice-total"><span>공급대가</span><b>{won(receipt.amount)}</b></div></div><div className="invoice-issued"><BadgeCheck size={15}/> 발급 완료 · 시연용 영수증 요약</div></section></div>}
  </>
}

