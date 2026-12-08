import { Suspense } from 'react'
import { Workspace } from '@/components/workspace'
import { Loading } from '@/components/workspace-ui'
import { notFound } from 'next/navigation'

export default async function Page({ params }: { params: Promise<{ workspace: string[] }> }) {
  const path = (await params).workspace
  if (
    ![
      'explore',
      'library',
      'repositories',
      'community',
      'messages',
      'notifications',
      'activity',
      'profile',
      'settings',
      'billing',
      'shared',
    ].includes(path[0]) ||
    path.length > 2 ||
    (path[0] === 'repositories' && !path[1])
  )
    notFound()
  return (
    <Suspense
      fallback={
        <div className="page-wrap">
          <Loading />
        </div>
      }
    >
      <Workspace path={path} />
    </Suspense>
  )
}
