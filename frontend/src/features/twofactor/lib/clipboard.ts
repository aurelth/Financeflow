// Copia um texto para a área de transferência; devolve false se o navegador não permitir
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
