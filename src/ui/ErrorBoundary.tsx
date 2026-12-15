import { Component, type ReactNode } from 'react'

/** Se algo do 3D quebrar, mostra o motivo em vez de uma tela em branco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const webgl = /webgl/i.test(error.message)
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="max-w-md rounded-xl bg-zinc-900 p-5 text-sm shadow-lg ring-1 ring-white/10">
          <div className="mb-2 text-base font-semibold">Não deu para abrir o mapa 3D</div>
          <p className="mb-3 text-zinc-300">
            {webgl
              ? 'Este navegador não liberou o WebGL (3D). Tente outro navegador ou ative a aceleração de hardware.'
              : 'Algo falhou ao carregar a cena. Recarregue a página; se continuar, mande este erro:'}
          </p>
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded bg-black/40 p-2 text-xs text-red-300">
            {error.message}
          </pre>
          <button
            onClick={() => location.reload()}
            className="mt-3 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500"
          >
            Recarregar
          </button>
        </div>
      </div>
    )
  }
}
