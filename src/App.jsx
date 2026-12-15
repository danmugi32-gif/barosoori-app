import { useEffect, useMemo, useState } from 'react'
import { addDoc, collection, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage'
import { db, firebaseConfigured, storage } from './firebase'
import { ArrowLeft, ArrowRight, BadgeCheck, Camera, Check, ChevronRight, CircleHelp, Clock3, Coffee, Fan, FileCheck2, IceCreamBowl, MapPin, MessageCircle, Plus, Send, ShieldCheck, Snowflake, Star, Store, Wrench, X } from 'lucide-react'
import EquipmentRecords from './EquipmentRecords'

const profiles = [
  { id: 'kim-owner', role: 'owner', name: '김사장', detail: '강남 브루잉 카페', icon: Store },
  { id: 'park-tech', role: 'tech', name: '박기사', detail: '냉동공조 10년차 인증기사', icon: Wrench },
]
const defaultTechProfile = { name: '박기사', experienceYears: 10, introduction: '냉동공조 10년차 인증기사입니다. 원인부터 꼼꼼하게 확인하고 설명드려요.', serviceEquipment: ['제빙기', '냉동고', '에어컨'], serviceAreas: ['강남구', '서초구', '송파구'], rating: 4.9, completedJobs: 142, verified: true }
const readTechProfile = () => { try { return { ...defaultTechProfile, ...JSON.parse(localStorage.getItem('barosuri-tech-profile') || '{}') } } catch { return defaultTechProfile } }
const picture = (label, bg, accent) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420"><rect width="640" height="420" rx="32" fill="${bg}"/><rect x="150" y="74" width="340" height="270" rx="30" fill="#fff"/><rect x="180" y="102" width="280" height="190" rx="16" fill="${accent}"/><path d="M215 256h210M240 142h160M240 180h120" stroke="#fff" stroke-width="14" stroke-linecap="round" opacity=".78"/><circle cx="320" cy="318" r="11" fill="${accent}"/><text x="320" y="390" font-family="Arial,sans-serif" font-size="25" text-anchor="middle" fill="#496055">${label}</text></svg>`)}`
const sampleIcePhoto = picture('제빙기 내부 결빙 사진', '#eaf7ef', '#51b489')
const sampleFreezerPhoto = picture('냉동고 온도 표시 사진', '#edf4fb', '#6ca5d5')
const demoRequestsSeed = [
  { id: 'demo-ice', ownerId: 'kim-owner', ownerName: '김사장', equipment: '제빙기', symptom: '얼음이 작게 얼고 물이 계속 고여요.', address: '서울 강남구 역삼동', status: 'pending', urgent: true, photoUrl: sampleIcePhoto, photoName: '제빙기 고장 부위', sample: true, createdAt: null },
  { id: 'demo-freezer', ownerId: 'kim-owner', ownerName: '김사장', equipment: '냉동고', symptom: '냉기가 약해지고 소음이 커졌어요.', address: '서울 강남구 역삼동', status: 'pending', urgent: false, photoUrl: sampleFreezerPhoto, photoName: '냉동고 온도 표시', sample: true, createdAt: null },
]
const demoQuotesSeed = [
  { id: 'demo-quote-ice', requestId: 'demo-ice', technicianId: 'park-tech', amount: 118000, visitTime: '오늘 오후 2시 방문 가능', status: 'pending', technicianName: '박기사', technicianDetail: '냉동공조 10년차 인증기사', verified: true, rating: 4.9, jobs: 142, comment: '제빙기 냉매 충전 부품 보유 중, 바로 수리 가능해요.', createdAt: null },
]
const equipment = [
  { name: '제빙기', detail: '얼음이 안 만들어져요', icon: IceCreamBowl, tone: 'mint' },
  { name: '냉동고', detail: '냉기가 약하거나 멈췄어요', icon: Snowflake, tone: 'blue' },
  { name: '에어컨', detail: '냉방이 안 되거나 물이 새요', icon: Fan, tone: 'orange' },
  { name: '커피머신', detail: '추출이 안 되거나 이상해요', icon: Coffee, tone: 'purple' },
]
const won = value => new Intl.NumberFormat('ko-KR').format(Number(value || 0))
const readProfile = () => { try { return JSON.parse(localStorage.getItem('barosuri-profile') || 'null') } catch { return null } }
const money = amount => `${won(amount)}원`

export default function App() {
  const [profile, setProfile] = useState(readProfile)
  const [page, setPage] = useState(() => readProfile() ? 'home' : 'login')
  const [techProfile, setTechProfile] = useState(readTechProfile)
  const [techDraft, setTechDraft] = useState(readTechProfile)
  const [requests, setRequests] = useState(() => firebaseConfigured ? [] : demoRequestsSeed)
  const [demoQuotes, setDemoQuotes] = useState(() => firebaseConfigured ? [] : demoQuotesSeed)
  const [firebaseTechQuotes, setFirebaseTechQuotes] = useState([])
  const [firebaseOwnerQuotes, setFirebaseOwnerQuotes] = useState([])
  const [activeRequestId, setActiveRequestId] = useState('demo-ice')
  const [equipmentName, setEquipmentName] = useState('')
  const [symptom, setSymptom] = useState('')
  const [address, setAddress] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoName, setPhotoName] = useState('')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [quoteModalOpen, setQuoteModalOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [visitTime, setVisitTime] = useState('오늘 오후 2시 방문 가능')
  const [comment, setComment] = useState('')
  const [pendingMatch, setPendingMatch] = useState(null)
  const [selectedRequestForChat, setSelectedRequestForChat] = useState(null)
  const [selectedQuote, setSelectedQuote] = useState(null)
  const [chatId, setChatId] = useState('')
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [jobStatus, setJobStatus] = useState('matched')
  const [reviewStars, setReviewStars] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewSubmitted, setReviewSubmitted] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [page])

  useEffect(() => {
    if (!db) { setRequests(demoRequestsSeed); return }
    return onSnapshot(query(collection(db, 'requests'), orderBy('createdAt', 'desc')), snapshot => setRequests(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))), () => setNotice('요청을 불러오지 못했어요. Firebase 설정을 확인해 주세요.'))
  }, [])
  useEffect(() => {
    if (!db || profile?.role !== 'tech') { setFirebaseTechQuotes([]); return }
    return onSnapshot(query(collection(db, 'quotes'), where('technicianId', '==', profile.id)), snapshot => setFirebaseTechQuotes(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => Number(b.createdAt?.seconds || 0) - Number(a.createdAt?.seconds || 0))), () => setNotice('내 견적을 불러오지 못했어요.'))
  }, [profile])
  useEffect(() => {
    if (!db || profile?.role !== 'tech') return
    return onSnapshot(doc(db, 'technicians', profile.id), snapshot => { if (snapshot.exists()) setTechProfile(previous => ({ ...previous, ...snapshot.data() })) }, () => setNotice('기사 프로필을 불러오지 못했어요.'))
  }, [profile])
  useEffect(() => {
    if (!db || profile?.role !== 'owner' || !activeRequestId || activeRequestId.startsWith('demo-')) { setFirebaseOwnerQuotes([]); return }
    return onSnapshot(query(collection(db, 'quotes'), where('requestId', '==', activeRequestId)), snapshot => setFirebaseOwnerQuotes(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a, b) => Number(a.amount) - Number(b.amount))), () => setNotice('견적을 불러오지 못했어요.'))
  }, [profile, activeRequestId])
  useEffect(() => {
    if (!db || !chatId || chatId.startsWith('demo-')) return
    const stopMessages = onSnapshot(query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc')), snapshot => setMessages(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))), () => setNotice('채팅을 불러오지 못했어요.'))
    const stopChat = onSnapshot(doc(db, 'chats', chatId), snapshot => { if (snapshot.exists()) setJobStatus(snapshot.data().status || 'matched') })
    return () => { stopMessages(); stopChat() }
  }, [chatId])

  const ownerRequests = useMemo(() => profile?.role === 'owner' ? requests.filter(item => item.ownerId === profile.id) : [], [requests, profile])
  const pendingRequests = useMemo(() => requests.filter(item => item.status === 'pending'), [requests])
  const techQuotes = db ? firebaseTechQuotes : demoQuotes.filter(item => item.technicianId === profile?.id)
  const ownerQuotes = db && !activeRequestId?.startsWith('demo-') ? firebaseOwnerQuotes : demoQuotes.filter(item => item.requestId === activeRequestId)
  const activeRequest = requests.find(item => item.id === activeRequestId) || ownerRequests[0] || null
  const activeJobsCount = techQuotes.filter(item => item.status === 'matched' || item.status === 'visiting').length
  const completedJobsCount = techQuotes.filter(item => item.status === 'completed').length
  const pageHasContent = page === 'login'
    || (page === 'home' && ['owner', 'tech'].includes(profile?.role))
    || (page === 'equipment-records' && profile?.role === 'owner')
    || (page === 'tech-profile' && profile?.role === 'tech')
    || (page === 'request' && profile?.role === 'owner')
    || (page === 'request-detail' && Boolean(selectedRequest))
    || (page === 'quotes' && profile?.role === 'owner')
    || (page === 'chat' && Boolean(selectedRequestForChat))
  const unsafeMessage = /(?:\b\d{2,3}[-\s]?\d{3,4}[-\s]?\d{4}\b|\b\d{2,6}[-\s]\d{2,6}[-\s]\d{2,6}\b)/.test(message)
  const selectedRequestQuote = techQuotes.find(item => item.requestId === selectedRequest?.id)

  function loginAs(nextProfile) {
    setProfile(nextProfile)
    localStorage.setItem('barosuri-profile', JSON.stringify(nextProfile))
    if (nextProfile.role === 'owner') setActiveRequestId(ownerRequests[0]?.id || 'demo-ice')
    setPage('home')
    setNotice('')
  }
  function signOut() { localStorage.removeItem('barosuri-profile'); setProfile(null); setPage('login'); setNotice('') }
  function openTechProfile() { setTechDraft({ ...techProfile }); setPage('tech-profile') }
  function toggleTechEquipment(name) { setTechDraft(previous => ({ ...previous, serviceEquipment: previous.serviceEquipment.includes(name) ? previous.serviceEquipment.filter(item => item !== name) : [...previous.serviceEquipment, name] })) }
  async function saveTechProfile(event) {
    event.preventDefault()
    const updated = { ...techDraft, name: techDraft.name.trim(), experienceYears: Number(techDraft.experienceYears), introduction: techDraft.introduction.trim(), serviceAreas: techDraft.serviceAreas.map(area => area.trim()).filter(Boolean), serviceEquipment: techDraft.serviceEquipment }
    if (!updated.name || !updated.experienceYears || updated.experienceYears < 1) return setNotice('이름과 경력을 확인해 주세요.')
    if (!updated.serviceEquipment.length) return setNotice('수리 가능한 장비를 하나 이상 선택해 주세요.')
    if (!updated.serviceAreas.length) return setNotice('활동 지역을 하나 이상 입력해 주세요.')
    setBusy(true)
    try {
      if (db) await setDoc(doc(db, 'technicians', profile.id), { ...updated, verified: true, updatedAt: serverTimestamp() }, { merge: true })
      setTechProfile(updated)
      localStorage.setItem('barosuri-tech-profile', JSON.stringify(updated))
      setPage('home')
      setNotice('기사 프로필을 저장했어요.')
    } catch { setNotice('프로필을 저장하지 못했어요. Firebase 연결을 확인해 주세요.') }
    finally { setBusy(false) }
  }
  function showRequestDetails(request) { setSelectedRequest(request); setQuoteModalOpen(false); setPage('request-detail') }
  function clearNotice() { setNotice('') }
  function resetForm() { setEquipmentName(''); setSymptom(''); setAddress(''); setUrgent(false); setPhotoFile(null); setPhotoPreview(''); setPhotoName('') }

  function choosePhoto(file) {
    if (!file) return
    if (!file.type.startsWith('image/')) return setNotice('이미지 파일만 첨부할 수 있어요.')
    if (file.size > 5 * 1024 * 1024) return setNotice('사진은 5MB 이하로 선택해 주세요.')
    const reader = new FileReader()
    reader.onload = () => { setPhotoFile(file); setPhotoPreview(String(reader.result || '')); setPhotoName(file.name) }
    reader.onerror = () => setNotice('사진을 읽지 못했어요. 다시 선택해 주세요.')
    reader.readAsDataURL(file)
  }
  async function submitRequest(event) {
    event.preventDefault()
    if (!equipmentName || !symptom.trim() || !address.trim()) return setNotice('장비, 증상, 주소를 모두 입력해 주세요.')
    setBusy(true)
    try {
      const id = `demo-${Date.now()}`
      let photoUrl = photoPreview
      if (db) {
        const requestRef = doc(collection(db, 'requests'))
        photoUrl = ''
        if (photoFile) {
          if (!storage) throw new Error('Firebase Storage bucket이 설정되지 않았어요.')
          const imageRef = storageRef(storage, `request-images/${profile.id}/${requestRef.id}-${photoFile.name.replace(/[^\w.-]/g, '_')}`)
          await uploadBytes(imageRef, photoFile)
          photoUrl = await getDownloadURL(imageRef)
        }
        await setDoc(requestRef, { ownerId: profile.id, ownerName: profile.name, ownerBusiness: profile.detail, equipment: equipmentName, symptom: symptom.trim(), address: address.trim(), urgent, photoUrl, photoName, status: 'pending', createdAt: serverTimestamp() })
        setActiveRequestId(requestRef.id)
      } else {
        const request = { id, ownerId: profile.id, ownerName: profile.name, ownerBusiness: profile.detail, equipment: equipmentName, symptom: symptom.trim(), address: address.trim(), urgent, photoUrl, photoName, status: 'pending', sample: true, createdAt: null }
        setRequests(previous => [request, ...previous])
        setActiveRequestId(id)
        setNotice('시연용으로 접수했어요. 기사님 모드로 전환해 견적을 보내 보세요.')
      }
      resetForm()
      setPage('quotes')
    } catch (error) { setNotice(error.message?.includes('Storage') ? error.message : '접수에 실패했어요. Firebase 연결을 확인해 주세요.') }
    finally { setBusy(false) }
  }
  async function submitQuote(event) {
    event.preventDefault()
    if (!selectedRequest) return
    if (Number(amount) < 30000) return setNotice('출장 기본료는 30,000원 이상 입력해 주세요.')
    if (!visitTime.trim()) return setNotice('방문 예정 시간을 입력해 주세요.')
    setBusy(true)
    const profileInfo = { technicianId: profile.id, technicianName: techProfile.name, technicianDetail: `냉동공조 ${techProfile.experienceYears}년차 인증기사 · ${techProfile.serviceEquipment.join('·')} · ${techProfile.serviceAreas.join(', ')}`, technicianIntro: techProfile.introduction, technicianEquipment: techProfile.serviceEquipment, technicianAreas: techProfile.serviceAreas, verified: true, rating: techProfile.rating || 4.9, jobs: techProfile.completedJobs || 142, comment: comment.trim() || techProfile.introduction || '요청 내용을 확인하고 꼼꼼하게 수리하겠습니다.' }
    try {
      if (db && !selectedRequest.sample) await addDoc(collection(db, 'quotes'), { requestId: selectedRequest.id, amount: Number(amount), visitTime: visitTime.trim(), status: 'pending', ...profileInfo, createdAt: serverTimestamp() })
      else setDemoQuotes(previous => [...previous, { id: `demo-quote-${Date.now()}`, requestId: selectedRequest.id, amount: Number(amount), visitTime: visitTime.trim(), status: 'pending', ...profileInfo, createdAt: null }])
      setAmount(''); setComment(''); setQuoteModalOpen(false); setSelectedRequest(null); setPage('home'); setNotice('견적을 보냈어요. 사장님이 확인할 수 있습니다.')
    } catch { setNotice('견적 제출에 실패했어요.') }
    finally { setBusy(false) }
  }
  function openEscrow(request, quote) { setPendingMatch({ request, quote }) }
  async function confirmEscrow() {
    if (!pendingMatch) return
    const { request, quote } = pendingMatch
    setBusy(true)
    try {
      if (db && !request.sample) {
        await updateDoc(doc(db, 'requests', request.id), { status: 'matched', paymentStatus: 'held', matchedQuoteId: quote.id, matchedTechnicianId: quote.technicianId, matchedAt: serverTimestamp() })
        await updateDoc(doc(db, 'quotes', quote.id), { status: 'matched' })
        const chatRef = await addDoc(collection(db, 'chats'), { requestId: request.id, quoteId: quote.id, ownerId: request.ownerId, technicianId: quote.technicianId, status: 'matched', paymentStatus: 'held', createdAt: serverTimestamp() })
        setChatId(chatRef.id)
      } else {
        setRequests(previous => previous.map(item => item.id === request.id ? { ...item, status: 'matched', paymentStatus: 'held' } : item))
        setDemoQuotes(previous => previous.map(item => item.id === quote.id ? { ...item, status: 'matched' } : item))
        setChatId(`demo-${request.id}`)
        setMessages([{ id: 'welcome', sender: quote.technicianId, text: `안녕하세요, ${request.ownerName || '사장님'}! ${quote.visitTime}에 방문하겠습니다. 장비 상태를 함께 확인해 볼게요.` }])
      }
      setSelectedRequestForChat(request); setSelectedQuote({ ...quote, status: 'matched' }); setJobStatus('matched'); setReviewSubmitted(false); setReviewText(''); setReviewStars(5)
      setPendingMatch(null); setPage('chat')
    } catch { setNotice('매칭/결제 확인을 처리하지 못했어요. 다시 시도해 주세요.') }
    finally { setBusy(false) }
  }
  async function updateProgress(nextStatus) {
    if (db && chatId && !chatId.startsWith('demo-')) {
      try {
        await updateDoc(doc(db, 'chats', chatId), { status: nextStatus, updatedAt: serverTimestamp() })
        await updateDoc(doc(db, 'requests', selectedRequestForChat.id), { status: nextStatus, ...(nextStatus === 'completed' ? { completedAt: serverTimestamp(), invoiceStatus: 'issued' } : {}) })
        if (selectedQuote?.id) await updateDoc(doc(db, 'quotes', selectedQuote.id), { status: nextStatus })
      } catch { setNotice('수리 상태를 변경하지 못했어요.'); return }
    } else {
      setRequests(previous => previous.map(item => item.id === selectedRequestForChat.id ? { ...item, status: nextStatus, ...(nextStatus === 'completed' ? { invoiceStatus: 'issued' } : {}) } : item))
      if (selectedQuote?.id) setDemoQuotes(previous => previous.map(item => item.id === selectedQuote.id ? { ...item, status: nextStatus } : item))
    }
    setJobStatus(nextStatus)
    if (nextStatus === 'visiting') setNotice('방문 상태를 사장님에게 알렸어요.')
  }
  async function submitReview(event) {
    event.preventDefault()
    if (db && selectedQuote?.id && !selectedQuote.id.startsWith('demo-')) {
      try { await updateDoc(doc(db, 'quotes', selectedQuote.id), { review: { stars: reviewStars, text: reviewText.trim() }, reviewedAt: serverTimestamp() }) }
      catch { setNotice('리뷰를 저장하지 못했어요.'); return }
    }
    setReviewSubmitted(true); setNotice('리뷰를 남겨 주셔서 감사해요.')
  }
  async function sendMessage(event) {
    event.preventDefault()
    const text = message.trim()
    if (!text) return
    try {
      if (db && chatId && !chatId.startsWith('demo-')) await addDoc(collection(db, 'chats', chatId, 'messages'), { text, senderId: profile.id, senderRole: profile.role, createdAt: serverTimestamp() })
      else setMessages(previous => [...previous, { id: String(Date.now()), senderId: profile.id, senderRole: profile.role, text }])
      setMessage('')
    } catch { setNotice('메시지를 보내지 못했어요.') }
  }
  const back = () => { if (page === 'request-detail') { setSelectedRequest(null); setPage('home') } else if (page === 'request') setPage('home'); else if (page === 'quotes') setPage('home'); else if (page === 'chat') setPage('quotes'); else setPage('home') }

  return <div className="outer"><div className="app">
    <header className="topbar">
      {page !== 'home' && page !== 'login' && <button className="icon-btn" onClick={back} aria-label="뒤로"><ArrowLeft size={19}/></button>}
      <button className="brand" onClick={() => profile ? setPage('home') : setPage('login')}><span className="brand-icon"><Wrench size={17}/></span>바로수리</button>
      {profile ? <button className="profile-switch" onClick={() => setPage('login')}><span>{profile.role === 'tech' ? techProfile.name : profile.name}</span><span className="switch-label">역할 전환</span></button> : <button className="icon-btn help" onClick={() => setNotice('사장님 또는 기사님을 선택해 시연을 시작해 주세요.')} aria-label="도움말"><CircleHelp size={20}/></button>}
    </header>

    {page === 'login' && <main className="login-page"><div className="login-mark"><Wrench size={25}/></div><span className="eyebrow">BAROSURI PARTNER</span><h1>어떤 역할로<br/>시작할까요?</h1><p>시연 프로필을 선택하면 역할에 맞는<br/>화면과 요청만 보여드려요.</p><div className="profile-options">{profiles.map(item => { const Icon = item.icon; return <button className="profile-option" key={item.id} onClick={() => loginAs(item)}><span className={`profile-icon ${item.role}`}><Icon size={22}/></span><span><b>{item.name}</b><small>{item.detail}</small><em>{item.role === 'owner' ? '사장님으로 시작' : '기사님으로 시작'}</em></span><ChevronRight size={18}/></button>})}</div><div className="demo-caption"><ShieldCheck size={15}/> 간편 시연용 프로필 · 언제든 역할을 바꿀 수 있어요.</div></main>}

    {page === 'home' && profile?.role === 'owner' && <>
      <div className="mode-switch"><button className="on"><Store size={15}/> 사장님 모드</button><button onClick={() => loginAs(profiles[1])}><Wrench size={15}/> 기사님 모드</button></div>
      {!firebaseConfigured && <div className="demo-note">✦ 데모 모드 <span>시연 데이터로 흐름을 확인할 수 있어요</span></div>}
      <main className="home pad">
        <div className="hero"><div className="eyebrow pill">● 상업용 장비 수리 매칭</div><h1>고장 난 장비,<br/><em>바로</em> 해결해요</h1><p>믿을 수 있는 전문 기사님과<br/>빠르게 연결해 드릴게요.</p><div className="hero-art"><Wrench size={34}/><b>✦</b></div></div>
        <div className="section-title"><div><small>수리 신청</small><h2>어떤 장비가 고장 났나요?</h2></div><span>01 <i>/ 03</i></span></div>
        <div className="equipment-list">{equipment.map(item => { const Icon = item.icon; return <button className="equipment" key={item.name} onClick={() => { setEquipmentName(item.name); setPage('request') }}><span className={`equip-icon ${item.tone}`}><Icon size={21}/></span><span><b>{item.name}</b><small>{item.detail}</small></span><ChevronRight className="chevron" size={17}/></button>})}</div>
        <div className="trust"><span><ShieldCheck/> 검증된 기사</span><i/><span><BadgeCheck/> 견적 비교 무료</span><i/><span><MessageCircle/> 안심 채팅</span></div>
        <button className="equipment-records-shortcut" onClick={() => setPage('equipment-records')}><span><FileCheck2 size={18}/></span><div><b>장비 이력 · 영수증 관리</b><small>수리 기록과 A/S 보증, 세금계산서를 모아보세요</small></div><ChevronRight size={17}/></button>
        <div className="owner-requests"><div className="section-title"><div><small>MY REPAIRS</small><h2>내 수리 요청 <strong>{ownerRequests.length}</strong></h2></div><span className="live">● 실시간</span></div>
          {ownerRequests.map(item => { const count = (db ? (item.id === activeRequestId ? firebaseOwnerQuotes.length : 0) : demoQuotes.filter(q => q.requestId === item.id).length); return <article className="owner-request" key={item.id}><div className="owner-request-top"><span className={`tag status-${item.status}`}>{item.status === 'completed' ? '수리 완료' : item.status === 'matched' || item.status === 'visiting' ? '기사님 매칭' : '견적 받는 중'}</span>{item.urgent && <span className="urgent-badge">긴급 · 2시간 내 방문 희망</span>}</div><b>{item.equipment} · {item.address}</b><small>{item.symptom}</small><button className="outline" onClick={() => { setActiveRequestId(item.id); setPage('quotes') }}>견적 {count}건 보기 <ArrowRight size={14}/></button></article>})}
          {!ownerRequests.length && <div className="empty mini-empty"><b>아직 접수한 요청이 없어요</b><span>위에서 장비를 선택해 수리를 접수해 보세요.</span></div>}
        </div>
      </main>
    </>}

    {page === 'equipment-records' && profile?.role === 'owner' && <EquipmentRecords/>}

    {page === 'home' && profile?.role === 'tech' && <>
      <div className="mode-switch"><button onClick={() => loginAs(profiles[0])}><Store size={15}/> 사장님 모드</button><button className="on"><Wrench size={15}/> 기사님 모드</button></div>
      {!firebaseConfigured && <div className="demo-note">✦ 데모 모드 <span>요청과 견적은 이 기기에서 시연돼요</span></div>}
      <main className="pad tech-home"><div className="tech-title-row"><div><div className="eyebrow">PARTNER CENTER</div><h1>안녕하세요, {techProfile.name}님.<br/>새 요청을 확인해 보세요.</h1><p className="muted">냉동공조 {techProfile.experienceYears}년차 인증기사 프로필</p></div><button className="manage-profile" onClick={openTechProfile}><Store size={15}/> 프로필 관리</button></div><div className="summary"><span>새로운 요청 <b>{pendingRequests.length}<small>건</small></b></span><Wrench/></div>
        <section className="activity-panel"><div className="activity-heading"><div><small>MY ACTIVITY</small><b>내 활동 요약</b></div><span className="activity-rating"><Star size={13} fill="currentColor"/> {techProfile.rating || 4.9} <i>·</i> 누적 수리 {techProfile.completedJobs || 142}건</span></div><div className="activity-grid"><div className="activity-stat incoming"><small>대기 요청</small><b>{pendingRequests.length}<i>건</i></b><span>지금 확인 가능</span></div><div className="activity-stat sent"><small>보낸 견적</small><b>{techQuotes.length}<i>건</i></b><span>전체 견적</span></div><div className="activity-stat active"><small>매칭 · 진행 중</small><b>{activeJobsCount}<i>건</i></b><span>방문 및 작업 진행</span></div><div className="activity-stat done"><small>수리 완료</small><b>{completedJobsCount}<i>건</i></b><span>완료 승인 기준</span></div></div><div className="activity-note"><ShieldCheck size={14}/> 요청과 견적 상태가 바뀌면 요약 수치도 자동으로 업데이트돼요.</div></section>
        <div className="section-title"><div><small>NEARBY REQUESTS</small><h2>주변 수리 요청</h2></div><span className="live">● 실시간</span></div>
        <div className="cards">{pendingRequests.map(item => { const quote = techQuotes.find(q => q.requestId === item.id); return <article className="request-card" key={item.id}><div className="row"><span className="tag">{item.equipment} 수리</span><div className="request-badges">{item.urgent && <span className="urgent-badge">긴급 요청</span>}<small>새 요청</small></div></div><p>{item.symptom}</p>{item.photoUrl && <button className="request-photo" onClick={() => showRequestDetails(item)}><img src={item.photoUrl} alt={item.photoName || '고장 부위 사진'}/><span>고장 부위 사진</span></button>}<div className="muted location"><MapPin size={14}/>{item.address}</div><div className="request-foot"><span>예상 공임 <b>10~15만 원</b></span>{quote && <span className="submitted">견적 제출 · {money(quote.amount)}</span>}<button className="outline" onClick={() => showRequestDetails(item)}>요청 자세히 보기 <ArrowRight size={14}/></button></div></article>})}{!pendingRequests.length && <div className="empty"><Clock3/><b>새로운 요청을 기다리고 있어요</b><span>요청이 등록되면 실시간으로 표시돼요.</span></div>}</div>
        <div className="my-quotes"><div className="section-title"><div><small>MY QUOTES</small><h2>내가 보낸 견적 <strong>{techQuotes.length}</strong></h2></div></div>{techQuotes.map(q => { const request = requests.find(item => item.id === q.requestId); return <article className="my-quote" key={q.id}><div><b>{request?.equipment || '장비 수리'} · {request?.address || '요청 주소'}</b><small>{q.visitTime}</small></div><span className={`tag status-${q.status}`}>{q.status === 'completed' ? '수리 완료' : q.status === 'visiting' ? '기사 방문중' : q.status === 'matched' ? '매칭 및 결제완료' : '견적 대기'}</span><strong>{money(q.amount)}</strong><button className="outline" onClick={() => request ? showRequestDetails(request) : setNotice('연결된 수리 요청을 찾을 수 없어요.')}>요청 내용 보기 <ArrowRight size={14}/></button></article>})}{!techQuotes.length && <div className="empty mini-empty"><span>견적을 보내면 상태를 여기서 확인할 수 있어요.</span></div>}</div>
      </main>
    </>}

    {page === 'tech-profile' && profile?.role === 'tech' && <main className="form-page tech-profile-page"><div className="eyebrow">TECHNICIAN PROFILE <span className="tag status-matched"><BadgeCheck size={12}/> 인증 완료</span></div><h1>기사 프로필을<br/>관리해요</h1><p className="muted intro">저장한 프로필은 사장님 견적 카드에도 표시됩니다.</p><div className="profile-preview"><span className="profile-preview-avatar"><Wrench size={22}/></span><div><b>{techDraft.name || '기사님 이름'}</b><small>냉동공조 {techDraft.experienceYears || 0}년차 인증기사</small><span><Star size={12} fill="currentColor"/> {techProfile.rating || 4.9} · 누적 수리 {techProfile.completedJobs || 142}건</span></div></div><form className="form tech-profile-form" onSubmit={saveTechProfile}><label>기사님 이름<input value={techDraft.name} onChange={event => setTechDraft(previous => ({ ...previous, name: event.target.value }))} maxLength="20" placeholder="예: 박기사" required/></label><label>경력 연수<div className="input-icon"><input type="number" min="1" max="60" value={techDraft.experienceYears} onChange={event => setTechDraft(previous => ({ ...previous, experienceYears: event.target.value }))} required/><span>년</span></div></label><label>한 줄 소개<textarea value={techDraft.introduction} onChange={event => setTechDraft(previous => ({ ...previous, introduction: event.target.value }))} maxLength="120" rows="3" placeholder="고객에게 자신을 소개해 주세요."/></label><div className="profile-field"><b>수리 가능 장비</b><small>해당하는 장비를 모두 선택해 주세요.</small><div className="equipment-chips">{equipment.map(item => <button type="button" key={item.name} className={techDraft.serviceEquipment.includes(item.name) ? 'selected-chip' : ''} onClick={() => setTechDraft(previous => ({ ...previous, serviceEquipment: previous.serviceEquipment.includes(item.name) ? previous.serviceEquipment.filter(name => name !== item.name) : [...previous.serviceEquipment, item.name] }))}>{techDraft.serviceEquipment.includes(item.name) && <Check size={13}/>} {item.name}</button>)}</div></div><label>활동 지역<div className="input-icon"><MapPin size={16}/><input value={techDraft.serviceAreas.join(', ')} onChange={event => setTechDraft(previous => ({ ...previous, serviceAreas: event.target.value.split(',').map(area => area.trim()).filter(Boolean) }))} placeholder="강남구, 서초구, 송파구" required/></div><small className="field-hint">쉼표로 구분해 입력해 주세요.</small></label><div className="verification-note"><ShieldCheck size={16}/><span><b>사업자/자격 인증 완료</b><small>인증 정보는 운영자가 확인한 시연 프로필로 표시됩니다.</small></span><BadgeCheck size={17}/></div><button className="primary" disabled={busy}>{busy ? '저장 중이에요' : '프로필 저장하기'} <Check size={17}/></button></form></main>}

    {page === 'request' && <main className="form-page"><div className="eyebrow">REPAIR REQUEST <span className="step">01 <i>/ 03</i></span></div><h1>수리 정보를<br/>알려주세요</h1><p className="muted intro">기사님께 전달할 내용을 작성해 주세요.</p><div className="price-banner"><span>✦</span><div><small>안심 가격 가이드</small><b>평균 시장 공임은 10만~15만 원 선입니다</b><p>장비 상태에 따라 달라질 수 있어요.</p></div></div>
      <form className="form" onSubmit={submitRequest}><label>고장 증상<textarea required maxLength="500" value={symptom} onChange={event => setSymptom(event.target.value)} placeholder="언제부터 어떤 문제가 생겼는지 알려주세요." rows="4"/></label><div className="count">{symptom.length}/500</div><label>수리 받을 주소<div className="input-icon"><MapPin size={16}/><input required value={address} onChange={event => setAddress(event.target.value)} placeholder="예: 서울 강남구 역삼동"/></div></label>
        <div className="urgency-toggle"><span className="urgency-icon"><Clock3 size={18}/></span><span><b>긴급 출동 요청</b><small>2시간 내 방문을 희망해요</small></span><label className="switch"><input type="checkbox" checked={urgent} onChange={event => setUrgent(event.target.checked)}/><span/></label></div>
        <div className="photo-field"><div className="photo-heading"><b>고장 부위 사진 첨부</b><small>사진을 올리면 더 정확한 견적을 받을 수 있어요.</small></div><label className="photo-upload"><Camera size={17}/><span>{photoPreview ? '다른 사진 선택' : '사진 선택'}</span><input type="file" accept="image/*" onChange={event => choosePhoto(event.target.files?.[0])}/></label>
          {!firebaseConfigured && <div className="sample-photos"><span>시연용 샘플</span><button type="button" onClick={() => { setPhotoFile(null); setPhotoPreview(sampleIcePhoto); setPhotoName('시연 샘플 · 제빙기 내부') }}><img src={sampleIcePhoto} alt="제빙기 샘플"/>제빙기</button><button type="button" onClick={() => { setPhotoFile(null); setPhotoPreview(sampleFreezerPhoto); setPhotoName('시연 샘플 · 냉동고 표시부') }}><img src={sampleFreezerPhoto} alt="냉동고 샘플"/>냉동고</button></div>}
          {photoPreview && <div className="photo-preview"><img src={photoPreview} alt="첨부할 고장 부위 미리보기"/><span>{photoName || '고장 부위 사진'}</span><button type="button" onClick={() => { setPhotoFile(null); setPhotoPreview(''); setPhotoName('') }} aria-label="사진 삭제"><X size={16}/></button></div>}
        </div>

        <div className="selected"><span className="equip-icon mint"><Wrench size={18}/></span><span><small>선택한 장비</small><b>{equipmentName}</b></span><button type="button" onClick={() => setPage('home')}>변경</button></div><button className="primary" disabled={busy}>{busy ? '접수 중이에요' : '수리 요청 보내기'} <ArrowRight size={17}/></button></form><div className="safe-note"><ShieldCheck size={15}/> 요청 정보는 매칭된 기사님에게만 전달돼요.</div></main>}
    {page === 'request-detail' && selectedRequest && <main className="form-page request-detail-page"><div className="eyebrow">REQUEST DETAILS <span className={`tag status-${selectedRequest.status || 'pending'}`}>{selectedRequest.status === 'matched' ? '매칭 완료' : selectedRequest.status === 'completed' ? '수리 완료' : '새 요청'}</span></div><h1>요청 내용을<br/>자세히 확인해요</h1><p className="muted intro">견적을 보내기 전에 장비와 방문 정보를 살펴보세요.</p><section className="requester-card"><span className="requester-avatar"><Store size={18}/></span><div><b>{selectedRequest.ownerName || '매장 사장님'}</b><small>{selectedRequest.ownerBusiness || '사업장 정보 미등록'}</small></div><span className="business-check"><BadgeCheck size={13}/> 사업장</span></section><div className="detail-equipment"><span className="equip-icon mint"><Wrench size={19}/></span><div><small>수리 장비</small><b>{selectedRequest.equipment}</b></div><span className="detail-time">{selectedRequest.createdAt?.toDate ? selectedRequest.createdAt.toDate().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }) : '방금 등록'}</span></div>{selectedRequest.urgent && <div className="detail-urgent"><Clock3 size={18}/><span><b>긴급 출동 요청</b><small>2시간 내 방문을 희망하는 요청이에요.</small></span></div>}<section className="detail-section"><div className="detail-label">고장 증상</div><p>{selectedRequest.symptom}</p></section><section className="detail-section address-section"><div className="detail-label"><MapPin size={14}/> 방문 주소</div><b>{selectedRequest.address}</b><small>정확한 방문 위치는 매칭 후 채팅에서 확인할 수 있어요.</small></section>{selectedRequest.photoUrl && <section className="detail-section"><div className="detail-label"><Camera size={14}/> 첨부 사진</div><img className="detail-photo" src={selectedRequest.photoUrl} alt={selectedRequest.photoName || '고장 부위 사진'}/><small className="photo-caption">{selectedRequest.photoName || '고장 부위 사진'}</small></section>}<div className="detail-price"><span>평균 시장 공임 가이드</span><b>10만~15만 원 선</b><small>부품 비용은 장비 상태에 따라 달라질 수 있어요.</small></div>{selectedRequestQuote ? <div className="already-quoted"><BadgeCheck size={16}/> 이 요청에 {money(selectedRequestQuote.amount)} 견적을 보냈어요.</div> : <div className="detail-actions"><div><small>예상 공임</small><b>10~15만 원</b></div><button className="primary" onClick={() => setQuoteModalOpen(true)}>견적 보내기 <ArrowRight size={17}/></button></div>}</main>}

    {page === 'quotes' && <main className="form-page"><div className="eyebrow">YOUR QUOTES <span className="step">03 <i>/ 03</i></span></div><h1>견적을 비교하고<br/>마음에 드는 분을 골라요</h1><p className="muted intro">기사님의 가격과 인증 정보, 방문 시간을 확인해요.</p>{activeRequest && <div className="recap"><div className="recap-tags"><span className="tag">{activeRequest.equipment} 요청</span>{activeRequest.urgent && <span className="urgent-badge">긴급 · 2시간 내 희망</span>}</div><b>{activeRequest.symptom}</b><small><MapPin size={13}/>{activeRequest.address}</small>{activeRequest.photoUrl && <img className="recap-photo" src={activeRequest.photoUrl} alt={activeRequest.photoName || '첨부 사진'}/>}</div>}
      <div className="section-title"><div><small>LIVE OFFERS</small><h2>받은 견적 <strong>{ownerQuotes.length}</strong></h2></div><span className="live">● 실시간</span></div>
      {ownerQuotes.length ? <div className="cards">{ownerQuotes.map(quote => <article className="quote-card" key={quote.id}><div className="quote-tech"><span className="avatar"><Wrench size={17}/></span><b>{quote.technicianName || '인증 기사님'}<small><BadgeCheck size={13}/> 사업자/자격 인증 완료 · {quote.technicianDetail || '냉동공조 전문기사'}</small></b><span className="rating"><Star size={13} fill="currentColor"/> {quote.rating || 4.9}</span></div><div className="trust-stats"><span>★ {quote.rating || 4.9} 평점</span><i/><span>누적 수리 {quote.jobs || 142}건</span><i/><span className="verified"><BadgeCheck size={13}/> 인증</span></div><div className="quote-price">{money(quote.amount)}<span>출장 및 기본 공임</span></div><div className="visit"><Clock3 size={14}/> 방문 예정 <b>{quote.visitTime || '오늘 방문 가능'}</b></div><div className="tech-comment"><MessageCircle size={15}/><span>“{quote.comment || '요청 내용을 확인하고 꼼꼼하게 수리하겠습니다.'}”</span></div><button className="primary compact" onClick={() => openEscrow(activeRequest, quote)}>기사님 선택하기 <ArrowRight size={16}/></button></article>)}</div> : <div className="waiting"><span className="waiting-icon"><Wrench/></span><b>주변 기사님에게 요청을 보냈어요</b><p>기사님 모드로 전환해 견적을 제출하면<br/>이 화면에서 실시간으로 비교할 수 있어요.</p><div className="progress"><i/></div><small>요청을 확인하고 있어요</small></div>}
      <button className="text-button" onClick={() => setPage('home')}><ArrowLeft size={14}/> 내 요청 목록으로</button></main>}

    {page === 'chat' && selectedRequestForChat && <main className="chat"><div className="chat-head"><span className="avatar"><Wrench size={18}/></span><span><b>{selectedQuote?.technicianName || '바로수리 인증 기사님'}</b><small><span className="live-dot"/> {selectedQuote?.technicianDetail || '인증 기사'} · 안심 채팅</small></span><span className="safe-badge"><ShieldCheck size={14}/> 안전</span></div>
      <div className="job-progress"><div className="progress-track"><i className={jobStatus === 'visiting' || jobStatus === 'completed' ? 'done' : ''}/></div>{[{ id: 'matched', label: '매칭 및 결제완료' }, { id: 'visiting', label: '기사 방문중' }, { id: 'completed', label: '수리 완료 승인' }].map((step, index) => { const activeIndex = ['matched', 'visiting', 'completed'].indexOf(jobStatus); return <div className={`progress-step ${index <= activeIndex ? 'current' : ''}`} key={step.id}><span>{index < activeIndex ? <Check size={12}/> : index + 1}</span><small>{step.label}</small></div>})}</div>
      <div className="matched"><span><Check size={17}/></span><b>에스크로 안전결제 확인 완료<small>{selectedQuote?.visitTime || '방문 일정을 조율해 주세요'} · 30일 무상 A/S 보증</small></b></div>
      {profile.role === 'tech' && jobStatus === 'matched' && <button className="visiting-button" onClick={() => updateProgress('visiting')}>기사 방문중으로 변경 <ArrowRight size={15}/></button>}
      {profile.role === 'owner' && (jobStatus === 'matched' || jobStatus === 'visiting') && <button className="approve-button" onClick={() => updateProgress('completed')}><Check size={16}/> 수리 완료 승인</button>}
      <div className="chat-intro"><ShieldCheck/><b>바로수리 안심 채팅</b><small>안전한 거래를 위해 앱 안에서<br/>대화를 나눠 주세요.</small></div>
      <div className="messages">{messages.map((item, index) => <div key={item.id} className={`message ${(item.senderId || item.sender) === profile.id || item.senderRole === profile.role || item.sender === profile.role ? 'mine' : ''}`}><span>{item.text}</span><small>{item.createdAt?.toDate ? item.createdAt.toDate().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : index === 0 ? '오후 1:24' : '방금'}</small></div>)}</div>
      {jobStatus === 'completed' && <div className="completion-panel"><div className="receipt-card"><div className="receipt-title"><span><FileCheck2 size={19}/></span><div><b>수리 완료 · 결제 보호 종료</b><small>전자세금계산서 및 수리 확인서 발급 완료</small></div><BadgeCheck size={18}/></div><div className="receipt-row"><span>수리 장비</span><b>{selectedRequestForChat.equipment}</b></div><div className="receipt-row"><span>수리 기사</span><b>{selectedQuote?.technicianName || '박기사'}</b></div><div className="receipt-row"><span>결제 금액</span><b>{money(selectedQuote?.amount)}</b></div><div className="receipt-foot"><ShieldCheck size={14}/> 30일 무상 A/S 보증 적용</div></div>
        {profile.role === 'owner' && <div className="review-card"><b>{reviewSubmitted ? '리뷰를 남겨 주셔서 감사해요!' : '박기사님의 수리는 어떠셨나요?'}</b>{reviewSubmitted ? <div className="review-done">{Array.from({ length: reviewStars }, (_, i) => <Star key={i} size={16} fill="currentColor"/>)}<span>{reviewText || '만족스러운 수리였어요.'}</span></div> : <form onSubmit={submitReview}><div className="star-picker">{[1,2,3,4,5].map(star => <button type="button" key={star} onClick={() => setReviewStars(star)} aria-label={`${star}점`}><Star size={24} fill={star <= reviewStars ? 'currentColor' : 'none'}/></button>)}</div><textarea value={reviewText} onChange={event => setReviewText(event.target.value)} placeholder="기사님께 감사 인사를 남겨 주세요." rows="2"/><button className="primary compact">리뷰 등록하기</button></form>}</div>}</div>}
      {unsafeMessage && <div className="warning"><ShieldCheck size={17}/><span><b>안전한 거래를 위해 주의해 주세요</b><small>계좌번호나 전화번호는 채팅에서 공유하지 않는 것이 안전해요.</small></span><button onClick={() => setMessage('')}><X size={15}/></button></div>}
      {jobStatus !== 'completed' && <form className="composer" onSubmit={sendMessage}><button type="button" onClick={() => setNotice('사진 첨부 기능은 곧 제공될 예정이에요.')} aria-label="첨부"><Plus size={20}/></button><input value={message} onChange={event => setMessage(event.target.value)} placeholder="메시지를 입력해 주세요"/><button className="send" disabled={!message.trim()} aria-label="전송"><Send size={16}/></button></form>}
    </main>}

    {!pageHasContent && <main className="form-page recovery-page"><span className="profile-preview-avatar"><Wrench size={22}/></span><h1>화면을 다시 열게요</h1><p className="muted intro">선택한 견적이나 요청 정보를 찾지 못했어요. 기사님 홈으로 돌아가 다시 확인해 주세요.</p><button className="primary" onClick={() => { setPage(profile ? 'home' : 'login'); setSelectedRequest(null); setSelectedRequestForChat(null); setNotice('') }}>기사님 화면으로 돌아가기 <ArrowRight size={17}/></button></main>}

    <footer className="footer"><b><span>⌁</span> 바로수리</b><small>상업용 장비 수리, 더 빠르고 안심하게</small><i>© 2025 바로수리</i></footer>
    {notice && <div className="toast" role="status">{notice}<button onClick={clearNotice}><X size={15}/></button></div>}

    {selectedRequest && quoteModalOpen && page === 'request-detail' && <div className="backdrop" onClick={() => !busy && setQuoteModalOpen(false)}><section className="modal" onClick={event => event.stopPropagation()}><button className="close" onClick={() => setQuoteModalOpen(false)}><X size={18}/></button><div className="eyebrow">SEND A QUOTE</div><h2>견적을 보내시겠어요?</h2><p>{selectedRequest.equipment} · {selectedRequest.address}</p><div className="symptom">{selectedRequest.symptom}</div><form className="form" onSubmit={submitQuote}><label>견적 금액 (30,000원 이상)<div className="input-icon"><input type="number" min="30000" step="1000" required value={amount} onChange={event => setAmount(event.target.value)} placeholder="예: 120000"/><span>원</span></div></label><label>방문 예정 시간<div className="input-icon"><Clock3 size={16}/><input required value={visitTime} onChange={event => setVisitTime(event.target.value)}/></div></label><label>기사님 한줄 코멘트<textarea maxLength="120" rows="2" value={comment} onChange={event => setComment(event.target.value)} placeholder="예: 부품 보유 중, 바로 수리 가능해요."/></label><button className="primary" disabled={busy}>{busy ? '제출 중이에요' : '견적 제출하기'} <ArrowRight size={16}/></button></form></section></div>}
    {pendingMatch && <div className="backdrop" onClick={() => !busy && setPendingMatch(null)}><section className="modal escrow-modal" onClick={event => event.stopPropagation()}><button className="close" onClick={() => setPendingMatch(null)}><X size={18}/></button><span className="escrow-mark"><ShieldCheck size={24}/></span><div className="eyebrow">BAROSURI SAFE PAY</div><h2>에스크로 안심 결제 확인</h2><p className="escrow-copy">플랫폼 안전결제 시 30일 무상 A/S 보증 및 전자세금계산서가 자동 발급됩니다.</p><div className="escrow-summary"><span>{pendingMatch.request.equipment} 수리 · {pendingMatch.quote.technicianName || '인증 기사님'}</span><b>{money(pendingMatch.quote.amount)}</b><small><ShieldCheck size={14}/> 수리가 완료될 때까지 플랫폼이 결제를 안전하게 보관합니다.</small></div><button className="primary" disabled={busy} onClick={confirmEscrow}>{busy ? '확인 중이에요' : '안심 결제 확인하고 채팅 시작'} <ArrowRight size={17}/></button><small className="demo-payment-note">시연용 결제 확인이며 실제 결제/과금은 발생하지 않습니다.</small></section></div>}
  </div></div>
}

