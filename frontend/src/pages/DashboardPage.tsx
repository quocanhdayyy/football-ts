import { Link } from 'react-router'

const sections = [
  { path: '/players', number: '01', title: 'Cầu thủ', description: 'Tra cứu hồ sơ, vị trí, thống kê và CLB cầu thủ đã thi đấu.' },
  { path: '/clubs', number: '02', title: 'Câu lạc bộ', description: 'Tìm CLB và xem thông tin liên quan đến đội bóng.' },
  { path: '/requirements', number: '03', title: 'Nhu cầu CLB', description: 'Tạo nhu cầu tuyển người với vị trí, độ tuổi, ngân sách và trần lương.' },
  { path: '/matching', number: '04', title: 'Tìm cầu thủ', description: 'So sánh ứng viên theo tài chính, chuyên môn và rủi ro.' },
  { path: '/shortlists', number: '05', title: 'Shortlist', description: 'Lưu những cầu thủ muốn theo dõi cùng ghi chú và mức ưu tiên.' },
  { path: '/match-results', number: '06', title: 'Lịch sử chấm điểm', description: 'Xem lại các kết quả đã lưu theo nhu cầu và cầu thủ.' },
] as const

export function DashboardPage() {
  return (
    <main className="dashboard-page">
      <section className="dashboard-directory" aria-labelledby="dashboard-directory-title">
        <div className="dashboard-directory-heading">
          <div>
            <span className="dashboard-section-kicker">TỔNG QUAN HỆ THỐNG</span>
            <h1 id="dashboard-directory-title">Bạn muốn làm gì hôm nay?</h1>
          </div>
          <p>Chọn một mục bên dưới để bắt đầu tra cứu, lập nhu cầu hoặc so sánh cầu thủ.</p>
        </div>
        <div className="dashboard-section-grid">
          {sections.map(section => (
            <Link className="dashboard-section-card" to={section.path} key={section.path}>
              <span className="dashboard-card-number">{section.number}</span>
              <h3>{section.title}</h3>
              <p>{section.description}</p>
              <span className="dashboard-card-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
