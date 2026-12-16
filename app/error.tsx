"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className="av-state fade-in" role="alert">
      <div className="pixel neon-magenta av-state-title">SEÑAL PERDIDA</div>
      <p>No se pudieron cargar los datos del Vault.</p>
      <button type="button" className="btn lg" onClick={() => retry()}>
        REINTENTAR
      </button>
    </div>
  );
}
