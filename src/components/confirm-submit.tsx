"use client";

/**
 * Botão de submit que pede confirmação nativa antes de disparar a server
 * action do form (usado em excluir/inativar). Esconder o botão nunca
 * substitui o guard — a action sempre revalida a permissão no servidor.
 */
export function ConfirmSubmit({
  message,
  className,
  children,
  ariaLabel,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
  ariaLabel?: string;
}) {
  return (
    <button
      type="submit"
      aria-label={ariaLabel}
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
