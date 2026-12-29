'use client'

import { Classroom } from '@/lib/auth/types'
import Navbar from '@/components/Navbar'
import Auth from '@/components/Auth'
import HomeButton from '@/components/HomeButton'
import { useRouter } from 'next/navigation'

interface TeacherHeaderProps {
  classroom: Classroom | null
  activeSection?: 'activities' | 'analytics' | 'finetuning' | null
  onHomeClick?: () => void
}

export function TeacherHeader({ classroom, activeSection, onHomeClick }: TeacherHeaderProps) {
  const router = useRouter()

  const handleHomeClick = () => {
    if (onHomeClick) {
      onHomeClick()
    } else {
      // Default: go to teacher page root
      router.push('/teacher')
    }
  }

  const getSectionTitle = () => {
    if (!activeSection) return ''
    switch (activeSection) {
      case 'activities': return 'Activities'
      case 'analytics': return 'Analytics'
      case 'finetuning': return 'Fine-Tuning'
      default: return ''
    }
  }

  return (
    <>
      <Navbar
        compact={true}
        leftContent={
          <HomeButton onClick={handleHomeClick} />
        }
        centerContent={
          classroom ? (
            <div className="text-center px-2">
              <div className="text-sm sm:text-base font-semibold text-slate-900 truncate tracking-tight leading-tight max-w-[140px] sm:max-w-none">
                {classroom.name}
              </div>
            </div>
          ) : null
        }
        rightContent={
          <Auth />
        }
      />
    </>
  )
}

