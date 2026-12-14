'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Archive,
  ExternalLink,
  Gift,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MapPin,
  Receipt,
  Settings,
  Tags,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/cn'

const LINKS = [
  { href: '/admin', label: 'Visão geral', icon: LayoutDashboard },
  { href: '/admin/produtos', label: 'Produtos', icon: Gift },
  { href: '/admin/listas', label: 'Listas privadas', icon: LockKeyhole },
  { href: '/admin/categorias', label: 'Categorias', icon: Tags },
  { href: '/admin/compradores', label: 'Compradores', icon: Users },
  { href: '/admin/compras', label: 'Compras', icon: Receipt },
  { href: '/admin/endereco', label: 'Endereço', icon: MapPin },
  { href: '/admin/backup', label: 'Backup', icon: Archive },
  { href: '/admin/configuracoes', label: 'Configurações', icon: Settings },
]

export function AdminNav() {
  const pathname = usePathname()
  const isActive = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href))

  return (
    <aside className="border-b border-sand bg-linen/50 lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between px-4 pt-4 sm:px-8 lg:block lg:px-6 lg:pt-8">
        <Link href="/admin" className="font-serif text-[26px] leading-none italic">
          Wishlist <span className="not-italic text-taupe">painel</span>
        </Link>
        <div className="flex items-center gap-1 lg:mt-3">
          <Link href="/" target="_blank" className="inline-flex min-h-9 items-center gap-1 px-2 text-[13px] text-taupe hover:text-espresso lg:px-0">
            Ver lista <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
      <nav aria-label="Seções do painel" className="mt-3 overflow-x-auto px-2 pb-2 sm:px-6 lg:mt-8 lg:px-3">
        <ul className="flex gap-1 lg:flex-col">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(href) ? 'page' : undefined}
                className={cn(
                  'flex min-h-10 items-center gap-2.5 rounded-xs px-3 text-[14px] whitespace-nowrap',
                  isActive(href) ? 'bg-espresso text-ivory' : 'text-taupe hover:bg-linen hover:text-espresso',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
          <li className="lg:mt-6">
            <form action="/api/admin/logout" method="post">
              <button
                type="submit"
                className="flex min-h-10 w-full items-center gap-2.5 rounded-xs px-3 text-[14px] whitespace-nowrap text-taupe hover:bg-linen hover:text-espresso"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Sair
              </button>
            </form>
          </li>
        </ul>
      </nav>
    </aside>
  )
}
