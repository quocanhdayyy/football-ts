import { Link, useSearchParams } from 'react-router'
import { safeRedirect, useAuth } from '../auth/auth-context'
import footballOverview from '../assets/football-overview.jpg'

export function WelcomePage() {
  const { user, logout } = useAuth()
  const [params] = useSearchParams()
  const next = safeRedirect(params.get('next'), '/overview')
  const startPath = next === '/' ? '/overview' : next

  return (
    <main className="welcome-page">
      <img className="welcome-background" src={footballOverview} alt="" />
      <div className="welcome-shade" aria-hidden="true" />
      <div className="welcome-inner">
        <header className="welcome-header">
          <div className="welcome-brand"><span className="brand-symbol" aria-hidden="true">FT</span><span>Football Transfer</span></div>
          <button className="welcome-logout" type="button" onClick={() => { void logout() }}>Đăng xuất</button>
        </header>

        <section className="welcome-content" aria-labelledby="welcome-title">
          <span className="welcome-eyebrow">HỆ THỐNG TUYỂN TRẠCH CẦU THỦ</span>
          <p className="welcome-greeting">Chào mừng, {user?.username ?? 'bạn'}</p>
          <h1 id="welcome-title">Tìm cầu thủ phù hợp cho kế hoạch của CLB.</h1>
          <div className="welcome-description">
            <p>
              Football Transfer giúp bạn tìm kiếm cầu thủ trên phạm vi tất cả CLB trong dữ liệu 5 giải VĐQG. Bạn có thể lọc theo vị trí, giải đấu hoặc CLB, rồi xem hồ sơ và thông tin thi đấu trước khi chọn ứng viên.
            </p>
            <p>
              Khi đã có mục tiêu, bạn tạo nhu cầu cho từng CLB và tự nhập ngân sách chuyển nhượng, trần lương. Hệ thống hỗ trợ so sánh cầu thủ theo chuyên môn, tài chính và rủi ro, lưu shortlist và xem lại kết quả chấm điểm.
            </p>
          </div>
          <Link className="welcome-start" to={startPath}>Bắt đầu <span aria-hidden="true">→</span></Link>
        </section>

        <div className="welcome-highlights" aria-label="Các chức năng chính">
          <div><strong>01 / Khám phá</strong><span>Tìm cầu thủ ở mọi CLB, xem hồ sơ và dữ liệu thi đấu.</span></div>
          <div><strong>02 / Lập kế hoạch</strong><span>Tạo nhu cầu cho CLB với ngân sách và trần lương bạn quyết định.</span></div>
          <div><strong>03 / Lựa chọn</strong><span>So sánh ứng viên, lưu shortlist và xem lại kết quả.</span></div>
        </div>
      </div>
    </main>
  )
}
