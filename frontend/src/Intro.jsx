import { Activity, ArrowRight, ClipboardList, ShieldCheck, Wallet, Users, Star } from 'lucide-react'
import chessPhoto from './assets/intro-chess.jpg'
import SoccerBall from './SoccerBall.jsx'

// Dataset figures shown on the intro. Counted from the database on 2026-12-17
// (players, clubs, leagues, V3 metrics, season); update them if the data is reloaded.
const FIGURES = [
  ['2.701', 'cầu thủ'],
  ['102', 'câu lạc bộ'],
  ['5', 'giải hàng đầu'],
  ['22', 'chỉ số chuyên môn'],
  ['25/26', 'mùa giải'],
]

const STEPS = [
  { icon: ClipboardList, title: 'Khai báo nhu cầu', text: 'CLB chọn vị trí, độ tuổi, ngân sách chuyển nhượng và trần lương cho bản hợp đồng cần tìm.' },
  { icon: Activity, title: 'Matching V3 chấm điểm', text: 'Mỗi cầu thủ được lọc theo phút thi đấu, tuổi, ngân sách, rồi chấm trên ba trụ: tài chính, đội hình và rủi ro.' },
  { icon: Star, title: 'Xem xét & shortlist', text: 'Đọc lý do xếp hạng, radar vai trò chiến thuật, rồi đưa ứng viên phù hợp vào shortlist.' },
]

const PILLARS = [
  { icon: Wallet, name: 'Tài chính', text: 'Phí và lương so với ngân sách' },
  { icon: Users, name: 'Đội hình', text: 'Độ hợp vai trò chiến thuật' },
  { icon: ShieldCheck, name: 'Rủi ro', text: 'Chấn thương, tuổi, hợp đồng' },
]


export default function Intro({ onStart }) {
  return <main className="intro">
    <svg className="intro-pitch" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="40" y="40" width="1120" height="720" rx="6" />
      <line x1="600" y1="40" x2="600" y2="760" />
      <circle cx="600" cy="400" r="110" />
      <rect x="40" y="220" width="170" height="360" />
      <rect x="990" y="220" width="170" height="360" />
      <rect x="40" y="320" width="60" height="160" />
      <rect x="1100" y="320" width="60" height="160" />
    </svg>

    <header className="intro-top">
      <div className="brand"><span className="brand-mark"><Activity size={19} /></span> TOUCHLINE</div>
      <button className="intro-ghost" onClick={() => onStart('login')}>Đăng nhập</button>
    </header>

    <section className="intro-hero">
      <div className="intro-copy">
        <span className="eyebrow">HỆ THỐNG HỖ TRỢ QUYẾT ĐỊNH CHUYỂN NHƯỢNG</span>
        <h1>Đúng cầu thủ.<br /><i>Đúng ngân sách.</i></h1>
        <p>Touchline ghép nhu cầu của câu lạc bộ với dữ liệu thi đấu, giá trị và lịch sử chấn thương của hàng nghìn cầu thủ châu Âu, rồi giải thích vì sao mỗi người được xếp hạng như vậy.</p>
        <div className="intro-cta">
          <button className="btn btn-primary intro-main" onClick={() => onStart('login')}>Bắt đầu <ArrowRight size={16} /></button>
          <button className="intro-ghost" onClick={() => onStart('register')}>Tạo tài khoản scout</button>
        </div>
      </div>

      <figure className="intro-stage">
        <div className="intro-photo"><img src={chessPhoto} alt="Lionel Messi và Cristiano Ronaldo ngồi đối diện bên bàn cờ" /></div>
        <figcaption><span className="eyebrow">CHIẾN LƯỢC CHUYỂN NHƯỢNG</span><b>Mỗi bản hợp đồng là một nước cờ.</b></figcaption>
        <div className="intro-ball" aria-hidden="true"><div className="intro-ball-bounce"><SoccerBall size={128} speed={1.4} /></div><div className="intro-ball-shadow" /></div>
        {PILLARS.map(({ icon: Icon, name, text }, i) => <div key={name} className={`intro-tag intro-tag-${i}`} aria-hidden="true"><span><Icon size={14} /></span><div><b>{name}</b><small>{text}</small></div></div>)}
      </figure>
    </section>

    <section className="intro-figures">
      {FIGURES.map(([n, label]) => <div key={label}><b>{n}</b><span>{label}</span></div>)}
    </section>

    <section className="intro-steps">
      {STEPS.map(({ icon: Icon, title, text }, i) => <article key={title}>
        <div className="intro-step-head"><span className="intro-step-no">0{i + 1}</span><Icon size={17} /></div>
        <h3>{title}</h3><p>{text}</p>
      </article>)}
    </section>

    <footer className="intro-foot"><span>SCOUTING · ANALYTICS · TRANSFERS</span><span>Dữ liệu công khai: Transfermarkt và các nguồn thống kê · mùa 2025/26</span></footer>
  </main>
}
