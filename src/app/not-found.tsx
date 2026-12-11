import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-20">
      <h1 className="font-serif text-5xl leading-none font-medium">Página não encontrada</h1>
      <p className="mt-4 text-[15px] text-taupe">O endereço pode ter mudado.</p>
      <Link href="/" className="mt-8 text-[15px] font-medium underline underline-offset-4">
        Voltar para a lista
      </Link>
    </main>
  )
}
