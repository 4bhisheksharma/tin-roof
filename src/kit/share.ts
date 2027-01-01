/** Copies only the URL to the clipboard. */
export async function share(_text: string, url = location.href): Promise<'shared' | 'copied' | 'failed'> {
  return (await copy(url)) ? 'copied' : 'failed'
}

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // Fallback for browsers without async clipboard permissions.
    const box = document.createElement('textarea')
    box.value = text
    box.style.cssText = 'position:fixed;opacity:0'
    document.body.append(box)
    box.select()
    const ok = document.execCommand('copy')
    box.remove()
    return ok
  }
}
