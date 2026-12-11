export function UnavailableState({ action }: { action?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-6 py-20">
      <p className="font-serif text-xl italic text-taupe">My Wishlist</p>
      <h1 className="mt-3 font-serif text-5xl leading-none font-medium">A lista não carregou agora</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-taupe">
        O servidor não respondeu como esperado. Atualize a página em alguns instantes. Se continuar, avise a dona da lista.
      </p>
      {action ? <div className="mt-8">{action}</div> : null}
    </main>
  )
}
