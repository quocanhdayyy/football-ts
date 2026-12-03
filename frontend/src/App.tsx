import { Button, Result } from 'antd'
import { Link, Route, Routes } from 'react-router'
import { ALL_NAV_ITEMS } from './app/navigation'
import { RequireAuth, RequireRole } from './auth/guards'
import { AppLayout } from './layouts/AppLayout'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { WelcomePage } from './pages/WelcomePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { SetupPage } from './pages/SetupPage'
import { ClubDetailPage } from './pages/clubs/ClubDetailPage'
import { ClubsPage } from './pages/clubs/ClubsPage'
import { PlayerDetailPage } from './pages/players/PlayerDetailPage'
import { PlayersPage } from './pages/players/PlayersPage'
import { MatchingPage } from './pages/matching/MatchingPage'
import { MatchResultDetailPage } from './pages/matchResults/MatchResultDetailPage'
import { MatchResultsPage } from './pages/matchResults/MatchResultsPage'
import { ShortlistsPage } from './pages/shortlists/ShortlistsPage'
import { NotificationsPage } from './pages/notifications/NotificationsPage'
import { RequirementDetailPage } from './pages/requirements/RequirementDetailPage'
import { RequirementsPage } from './pages/requirements/RequirementsPage'

// Menu paths that already have a real page; the rest stay placeholders until their step.
const BUILT = new Set(['/overview', '/players', '/clubs', '/requirements', '/matching', '/shortlists', '/match-results', '/notifications'])
const scoutRoutes = ALL_NAV_ITEMS.filter(item => !BUILT.has(item.path) && !item.roles)
const adminRoutes = ALL_NAV_ITEMS.filter(item => item.roles?.includes('ADMIN'))

function NotFound() {
  return <Result status="404" title="Không tìm thấy trang" subTitle="Đường dẫn này chưa được triển khai." extra={<Link to="/overview"><Button type="primary">Về Tổng quan</Button></Link>} />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/setup" element={<SetupPage />} />

      <Route element={<RequireAuth />}>
        <Route index element={<WelcomePage />} />
        <Route element={<AppLayout />}>
          <Route path="/overview" element={<DashboardPage />} />
          <Route path="/players" element={<PlayersPage />} />
          <Route path="/players/:playerId" element={<PlayerDetailPage />} />
          <Route path="/clubs" element={<ClubsPage />} />
          <Route path="/clubs/:clubId" element={<ClubDetailPage />} />
          <Route path="/matching" element={<MatchingPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/shortlists" element={<ShortlistsPage />} />
          <Route path="/match-results" element={<MatchResultsPage />} />
          <Route path="/match-results/:resultId" element={<MatchResultDetailPage />} />
          <Route path="/requirements" element={<RequirementsPage />} />
          <Route path="/requirements/:requirementId" element={<RequirementDetailPage />} />
          {scoutRoutes.map(item => <Route key={item.path} path={item.path} element={<PlaceholderPage title={item.label} />} />)}
          <Route element={<RequireRole roles={['ADMIN']} />}>
            {adminRoutes.map(item => <Route key={item.path} path={item.path} element={<PlaceholderPage title={item.label} />} />)}
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}
