import { BrandWordmark } from '@/components/auth/BrandWordmark'

interface AuthBrandPanelProps {
  headline: string
  subtext: string
}

/**
 * Lado de marca del layout split (login / registro): panel verde profundo
 * con wordmark, titular en serif y subtítulo. Oculto en mobile. Sin testimonio:
 * los que había citaban a personas inventadas (QA 2026-10-25 D16).
 */
export function AuthBrandPanel({ headline, subtext }: AuthBrandPanelProps) {
  return (
    <aside className='relative hidden flex-col overflow-hidden bg-[var(--nav)] px-14 py-12 text-white md:flex'>
      {/* círculos decorativos sutiles (efecto de profundidad) */}
      <span
        aria-hidden
        className='pointer-events-none absolute -bottom-32 -right-32 h-[360px] w-[360px] rounded-full bg-white/[0.03]'
      />
      <span
        aria-hidden
        className='pointer-events-none absolute -top-20 right-10 h-[220px] w-[220px] rounded-full bg-white/[0.025]'
      />

      <BrandWordmark size='lg' tone='light' className='relative z-10' />

      <div className='relative z-10 my-auto max-w-[30ch]'>
        <h2 className='text-[42px] font-extrabold leading-[1.02] tracking-[-0.04em]'>{headline}</h2>
        <p className='mt-[18px] text-base leading-[1.6] text-[var(--nav-txt)]'>{subtext}</p>
      </div>
    </aside>
  )
}
