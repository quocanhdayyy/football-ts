import { Result } from 'antd'

/** Temporary screen for routes whose feature step has not been built yet. */
export function PlaceholderPage({ title }: { title: string }) {
  return <Result status="info" title={title} subTitle="Màn hình này sẽ được xây ở các bước tiếp theo." />
}
