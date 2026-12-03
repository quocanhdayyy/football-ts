import type { UserRole } from '../api/types'

export type NavItem = {
  path: string
  label: string
  /** Omit for every signed-in role. */
  roles?: readonly UserRole[]
}
export type NavGroup = { key: string; label: string; items: readonly NavItem[] }

const ADMIN_ONLY = ['ADMIN'] as const satisfies readonly UserRole[]

// Single source for the sidebar and for route placeholders.
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    key: 'scouting', label: 'Tuyển trạch', items: [
      { path: '/overview', label: 'Tổng quan' },
      { path: '/matching', label: 'Tìm cầu thủ (Matching)' },
      { path: '/requirements', label: 'Nhu cầu CLB' },
      { path: '/shortlists', label: 'Shortlist' },
      { path: '/match-results', label: 'Lịch sử chấm điểm' },
    ],
  },
  {
    key: 'catalog', label: 'Dữ liệu', items: [
      { path: '/players', label: 'Cầu thủ' },
      { path: '/clubs', label: 'Câu lạc bộ' },
      { path: '/notifications', label: 'Thông báo' },
    ],
  },
  {
    key: 'admin', label: 'Quản trị', items: [
      { path: '/admin/catalog', label: 'Quản lý dữ liệu', roles: ADMIN_ONLY },
      { path: '/admin/users', label: 'Tài khoản', roles: ADMIN_ONLY },
      { path: '/admin/scoring-configs', label: 'Cấu hình chấm điểm', roles: ADMIN_ONLY },
      { path: '/admin/audit-logs', label: 'Nhật ký thay đổi', roles: ADMIN_ONLY },
    ],
  },
]

export const canSee = (item: NavItem, role: UserRole | null) => !item.roles || (role !== null && item.roles.includes(role))

export function navForRole(role: UserRole | null): NavGroup[] {
  return NAV_GROUPS
    .map(group => ({ ...group, items: group.items.filter(item => canSee(item, role)) }))
    .filter(group => group.items.length > 0)
}

/** Longest matching menu path, so /players/12 keeps "Cầu thủ" selected. */
export function activeNavPath(pathname: string): string {
  let best = ''
  for (const group of NAV_GROUPS) for (const { path } of group.items) {
    if ((pathname === path || pathname.startsWith(path + '/')) && path.length > best.length) best = path
  }
  return best || '/overview'
}

export const ALL_NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap(group => group.items)
