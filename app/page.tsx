'use client'
import dynamic from 'next/dynamic'

const Store = dynamic(() => import('./components/Store'), { ssr: false })

export default function Home() {
  return <Store />
}