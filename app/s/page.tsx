import type { Metadata } from 'next'
import ClaimForm from './ClaimForm'

export const metadata: Metadata = {
  title: '口令',
  robots: { index: false, follow: false, nocache: true },
}

export default function ClaimPage() {
  return <ClaimForm />
}
