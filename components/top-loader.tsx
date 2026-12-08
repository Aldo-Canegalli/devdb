'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

export function TopLoader() {
  const pathname = usePathname()
  const [active, setActive] = useState(false)

  useEffect(() => {
    setActive(true)
    const timer = setTimeout(() => setActive(false), 320)
    return () => clearTimeout(timer)
  }, [pathname])

  return <div className={`top-loader ${active ? 'active' : ''}`} aria-hidden="true" />
}
